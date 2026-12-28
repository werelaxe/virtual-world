/**
 * The scenes of the street (docs/style/life.md 6.5): the figures that stay in a place and what they bring.
 *
 * - street musicians at the listed spots, the mapped busking spots and the metro doors: one act per spot,
 *   12:00-23:00 in season (to 01:00 in the White Nights), a 40-60 min set and a pause, the open case 1.5 m in
 *   front, an arc of listeners 3-6 m away; a band with a drummer on Palace Square in the evening;
 * - street artists with easels, their boards of portraits and views, a sitter now and then;
 * - souvenir stalls with a vendor behind and people looking;
 * - queues at the museum doors and the doughnut cafe;
 * - wedding parties on Fridays and Saturdays: the couple, the photographer, the guests; every few minutes a couple
 *   lets a pair of white doves go (their cars are the traffic's: traffic/parked.js);
 * - fishermen at the parapets of the Neva (many in the smelt run of April and May);
 * - people sitting on the steps of the colonnade, of the descents to the water and on the parapet;
 * - cafe terraces: tables, chairs and parasols from May to October, people at the tables on dry warm days;
 * - smokers outside the bars at night;
 * - boat-trip barkers with megaphones at the corners of the Nevsky bridges, their ticket booths and A-boards;
 * - people in plush costumes at the corners of Nevsky, dove handlers on Palace Square and by Kazan Cathedral;
 * - circles of friends sitting on the grass of the Field of Mars and of New Holland;
 * - the crowd that comes to watch the bridges rise;
 * - the people of the New Year fair and tree, Father Frost, the crowd at the fireworks (feast.js).
 *
 * A scene is laid out once on the real ground (free pavement only, `places.blockedAt`) and kept; every few
 * seconds `want()` asks the crowd for the figures the hour, the season and the weather call for (fixed spots
 * of `Crowd._rebuildFixed`: filled and emptied out of sight), and lists the things to draw. `draw()` puts the
 * things into the gear renderer each frame: the standing ones within the draw distance, the held ones
 * (instrument, rod, bouquet) with the figure that holds them.
 */
import { hashFloat } from '../../core/rng.js';
import { PLACE, BLOCK } from './places.js';
import { ROLE } from './roles.js';
import { GEAR, VARIANT, TERRACE_SPAN } from './gear.js';
import { lowSeat, hipDrop, ACT } from './rig.js';
import { DOVE_EVERY, DOVE_TAKE, DOVE_GO, DOVE_FLY, doveHands, doveAt, doveFlight } from './doves.js';
import { LAYOUT, STRIDE, KIND, ARM } from './look.js';
import { ZONE, weddingSeason, whiteNights } from './demand.js';
import { sitesOf } from './sites.js';
import { createWalkStep } from '../nav/walk.js';
import { inSeason } from '../scooter/rules.js';
import { Feast } from './feast.js';
import { cityDraw, drawClosed } from '../../world/bridges/schedule.js';

/** `WHY` code of the crowd for a figure of a scene. */
export const WHY_SCENE = 13;
/** Most obstacles (stalls, tables, easels) the walkers are told about at once. */
export const GHOST_MAX = 256;

const L = LAYOUT;
const DEG = Math.PI / 180;
const yawOf = (fx, fz) => Math.atan2(fx, -fz);
const lerp = (a, b, t) => a + (b - a) * (t < 0 ? 0 : t > 1 ? 1 : t);
const hyp = (a, b) => Math.sqrt(a * a + b * b);

const WOOD = [0xc89b5a, 0xb07a3e, 0x8a5a2e, 0xd9b46a, 0x6b3f22];
const ACCORDION = [0x8a1e2b, 0x1c1d20, 0x2e5fa8, 0xe9e4d6, 0x1f6b4a];
const CASE = [0x8a1e2b, 0x1f2a44, 0x2a2420, 0x5a2a6b];
const STALL_A = [0xb3262b, 0x2f5fa8, 0x1f6b4a, 0xe8c21e, 0xd8d3c8, 0x7a1e2b];
const STALL_B = [0xf2efe6, 0xd8d3c8, 0x1f4e3a, 0x1f2a44, 0xb3262b];
const TABLE = [0x6b4a2e, 0xd8d3c8, 0x2b2c2f, 0x8a6a45, 0x3a3f35];
const CHAIR = [0xb9a486, 0x3f6b3a, 0x2b2c2f, 0x8a5a2e, 0xd8d3c8, 0x7a1e2b];
const PARASOL = [0xd9c9a3, 0x7a1e2b, 0x2f4f3a, 0xb5562f];
const TROUGH = [0x5b3d26, 0x34383a, 0x8a6a45, 0xcfc8b8];
/** Petunias. */
const BLOOM = [0xd8366f, 0x8a2fa0, 0xece8ee, 0xc22a3a, 0xe58aae];
const BLANKET = [0xa3222c, 0x2e5fa8, 0xd8a03a, 0x6a6f76];
const BUCKET = [0x2f6fb3, 0xd8d3c8, 0x2e9c74, 0xe8742a];
const FLOWERS = [0xe58aae, 0xf4f2ec, 0xb3262b, 0xf0d9a0, 0xc9a0dc];
const STOOL = [0x3a3f35, 0x1f2a44, 0x7a1e2b, 0x2b2c2f];
/** The lawns are cut into cells of this size, metres; how many rings of cells round the player are asked. */
const LAWN_CELL = 24;
const LAWN_RINGS = 5;
/** The heads of the plush costumes (a bear, a horse, a zebra): the plush, the muzzle and the mane. */
const PLUSH_HEAD = [
  [0x8a5a2b, 0xd9b98a],
  [0xb5793a, 0x3a2412],
  [0xf2f0ea, 0x1e1e22],
];
/** Ticket booths of the boat trips: the fascia and stripe, the body; the horns of the megaphones. */
const BOOTH_A = [0x2f6fb3, 0xc22a2a, 0xe8a21e, 0x1f6b4a, 0x1b2540];
const BOOTH_B = [0xf2efe6, 0xe4e0d4, 0xd8e2e8, 0xf2efe6];
const MEGA = [0xf2f2f0, 0xd4342f, 0xe8e2d4];
/** The navigation season of the rivers and canals, days of the year (life.md 8.6: 20 April - 15 November). */
const BOAT_SEASON = [110, 319];
/** Fleets of the rental scooters (street.md 10.12): yellow, purple, white-black. */
const SCOOTER_TINTS = [0xf5d21f, 0x7a3fc2, 0xf2f2f0];
/** Scooters the player has left somewhere, at most: the oldest is fetched away. */
const SCOOTERS_LEFT = 12;
const spotKey = (it) => `${Math.round(it.x * 20)}_${Math.round(it.z * 20)}`;
/** Rings round the player in which the bridge watchers are placed, nearest first, metres. */
const WATCH_RINGS = [0, 45, 90, 1e9];
/** The same for the cafes and the bars: a scene's share of the figures goes to the doors the player is near. */
const DOOR_RINGS = [0, 50, 100, 1e9];
const _smp = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const _wopt = new Int32Array(64);
const _wcost = new Float32Array(64);
const _wstep = createWalkStep();
const _whit = { wd: -1, s: 0, d: 0, x: 0, z: 0 };

const ACTS = {
  g: { role: ROLE.GUITARIST, aux: VARIANT.MUSIC_GUITAR, sound: 'busker.guitar', tints: WOOD, kase: VARIANT.MUSIC_CASE },
  v: { role: ROLE.VIOLINIST, aux: VARIANT.MUSIC_VIOLIN, sound: 'busker.violin', tints: WOOD, kase: VARIANT.MUSIC_CASE_SMALL },
  s: { role: ROLE.SAXOPHONIST, aux: VARIANT.MUSIC_SAX, sound: 'busker.sax', tints: WOOD, kase: VARIANT.MUSIC_CASE_SMALL },
  a: { role: ROLE.ACCORDIONIST, aux: VARIANT.MUSIC_ACCORDION, sound: 'busker.accordion', tints: ACCORDION, kase: VARIANT.MUSIC_HAT },
  f: { role: ROLE.SAXOPHONIST, variant: 1, aux: VARIANT.MUSIC_FLUTE, sound: 'busker.flute', tints: [0xffffff], kase: VARIANT.MUSIC_CASE_SMALL },
  // two violins; two trumpets, a trombone and a tuba in a shallow arc (`more`: metres to the right and forward of
  // the first player, the turn towards the others)
  d: { role: ROLE.VIOLINIST, aux: VARIANT.MUSIC_VIOLIN, sound: 'busker.violin', tints: WOOD, kase: VARIANT.MUSIC_CASE_SMALL, more: [{ aux: VARIANT.MUSIC_VIOLIN, r: 1.15, f: 0.1, turn: -0.45 }] },
  q: {
    role: ROLE.BRASS,
    aux: VARIANT.MUSIC_TRUMPET,
    sound: 'busker.brass',
    tints: [0xffffff],
    kase: VARIANT.MUSIC_CASE_SMALL,
    more: [
      { aux: VARIANT.MUSIC_TRUMPET, r: -1.05, f: 0.3, turn: 0.4 },
      { aux: VARIANT.MUSIC_TROMBONE, r: 1.0, f: 0.0, turn: -0.2 },
      { aux: VARIANT.MUSIC_TUBA, r: 1.95, f: 0.4, turn: -0.5, variant: 1 },
    ],
  },
};

/** A thing that stands in the street: what `GearRenderer.put` takes, and where. */
function item(kind, x, z, yaw, aux = 0, tint = 0xffffff, tint2 = 0xffffff) {
  return { kind, x, y: NaN, z, yaw: -yaw, aux, tint, tint2, scale: 1, spin: 0, phase: 0, fade: 1, roll: 0, pitch: 0, stretch: 1, pose: 0, drop: 0 };
}

/** A thing a figure holds: placed in the figure's frame (metres at 1.75 m: right, up, forward). */
function held(kind, aux, tint, tint2, right = 0, up = 0, fwd = 0, more) {
  return { kind, aux, tint, tint2: tint2 === undefined ? 0xffffff : tint2, right, up, fwd, scale: 1, roll: 0, pitch: 0, stretch: 1, pose: 0, drop: 0, spin: 0, ...more };
}

const pick = (list, u) => list[Math.min(list.length - 1, Math.floor(u * list.length))];

export class Scenes {
  /** @param {import('./crowd.js').Crowd} crowd */
  constructor(crowd) {
    this.c = crowd;
    const city = crowd.ctx && crowd.ctx.city;
    this.sites = sitesOf(city && city.id);
    /** Things standing in the street now (references into the layouts). */
    this.list = [];
    this.listN = 0;
    /** Parked scooters the player rode away from their row (`spotKey`), and the ones left standing elsewhere. */
    this.scootersTaken = new Set();
    this.scootersLeft = [];
    this._ground = null;
    /** Fixed spots whose figure holds something. */
    this.held = [];
    /** Obstacles for the walkers: x, z pairs. */
    this.ghosts = new Float32Array(GHOST_MAX * 2);
    this.ghostN = 0;
    /** Layouts by key (null: no room there). */
    this.cache = new Map();
    /** When a layout that needs the built ground was last looked for in vain (crowd seconds). */
    this._none = new Map();
    /** The wedding parties in sight of the crowd: the couple's spots and where their doves are in their minutes. */
    this._couples = [];
    this._coupleN = 0;
    this._dove = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, up: 0, fwd: 0 };
    /** How far the things are drawn, metres, and the share of the scenes' people (settings). */
    this.distance = 160;
    this.share = 1;
    /** Figures asked for at the last `want`, by scene. */
    this.counts = { music: 0, art: 0, stalls: 0, queue: 0, gather: 0, wedding: 0, fish: 0, steps: 0, terrace: 0, smoke: 0, bark: 0, touts: 0, lawn: 0, watch: 0, feast: 0 };
    /** The New Year and the fireworks. */
    this.feast = new Feast(this);
    /** Crowd seconds before which no megaphone calls again. */
    this._barkAt = 0;
    this.n = 0;
    this.drawn = 0;
    this._o = { scale: 1, tint: 0, tint2: 0, spin: 0, phase: 0, fade: 1, roll: 0, pitch: 0, aux: 0, stretch: 1, pose: 0, drop: 0 };
    this._wantFn = null;
    this._budget = 0;
    /** The act that sounds: `{ key, name, x, y, z, handle }`. */
    this._sound = null;
    /** Lights the scenes ask of the lamp light: key -> {on, h}. */
    this._glows = new Map();
    this._soundPos = { x: 0, y: 0, z: 0 };
    this._acts = [];
    /** The queues in sight of the crowd (`_queues`) and when each moves up next. */
    this._lines = [];
    this._lineAt = new Map();
    this._row = [];
    this._placesVersion = -1;
    /** The ledge a walk lane runs along (`_ledgeOf`), by lane. */
    this._ledge = new Map();
    /** The places of the descents laid out so far: x, z pairs by cells of 0.6 m (`_descentPlace`). */
    this._descTaken = new Map();
    // where people sit on the parapets now, x and z: the bridge watchers stand beside them, not in them
    this._parAt = [];
  }

  /* ------------------------------------------------------------------------------------ the ground */

  /** Pavement underfoot: free ground that is not the green of a park, with nothing built over it. */
  _free(x, z) {
    const P = this.c.places;
    return P.blockedAt(x, z) === BLOCK.FREE && !P.onGreen(x, z) && this._open(x, z);
  }

  /**
   * Nothing stands over a point. The buildings that hand-built landmarks replace are not in the tile data the
   * places are read from; the built ground knows their floors and roofs.
   */
  _open(x, z) {
    const g = this._ground;
    return !g || g.heightAt(x, z) < g.heightAt(x, z, 1) + 2.5;
  }

  /** Free ground on a disc: the centre and six points of the rim (`lawn`: grass will do as well). */
  _clear(x, z, r, lawn) {
    const P = this.c.places;
    const ok = (px, pz) => {
      const b = P.blockedAt(px, pz);
      return (lawn ? b === BLOCK.FREE || b === BLOCK.LAWN : b === BLOCK.FREE && !P.onGreen(px, pz)) && this._open(px, pz);
    };
    if (!ok(x, z)) return false;
    for (let a = 0; a < 6; a++) if (!ok(x + Math.cos(a * 1.0472) * r, z + Math.sin(a * 1.0472) * r)) return false;
    // no wall, fence or hedge through the middle of it
    return !P.wallNear(x, z, Math.min(r, 0.5));
  }

  /** Free ground with no wall or fence within arm's reach: where somebody stands in a line. */
  _stand(x, z) {
    return this._free(x, z) && !this.c.places.wallNear(x, z, 0.45);
  }

  /**
   * The lines people walk on round a point, as `[x, z, hx, hz]` every half metre: the lanes and the steps from
   * lane to lane at their ends. A queue leaves a gap where one crosses it.
   */
  _paths(x0, z0, r) {
    const c = this.c;
    const W = c.walk;
    const out = [];
    const put = (x, z, hx, hz) => {
      if (Math.abs(x - x0) < r && Math.abs(z - z0) < r) out.push(x, z, hx, hz);
    };
    const near = (x, z, len) => hyp(x - x0, z - z0) < r + len;
    for (let l = 0; l < c.nLanes; l++) {
      for (let dir = 0; dir < 2; dir++) {
        const wd = c.laneId[l] * 2 + dir;
        const len = W.length(wd);
        W.sample(wd, len / 2, 0, _smp);
        if (!near(_smp.x, _smp.z, len / 2 + 3)) continue;
        if (dir === 0) {
          for (let s = 0; s <= len; s += 0.5) {
            W.sample(wd, s, 0, _smp);
            put(_smp.x, _smp.z, _smp.hx, _smp.hz);
          }
        }
        const n = W.options(wd, _wopt, _wcost, 40);
        for (let k = 0; k < n; k++) {
          W.step(wd, _wopt[k], _wstep);
          const L = _wstep.length;
          if (!_wstep.allowed || L < 0.5) continue;
          const hx = (_wstep.x1 - _wstep.x0) / L;
          const hz = (_wstep.z1 - _wstep.z0) / L;
          for (let s = 0; s <= L; s += 0.5) put(_wstep.x0 + hx * s, _wstep.z0 + hz * s, hx, hz);
        }
      }
    }
    return out;
  }

  /** The nearest clear disc of radius `r` within `reach` of a point: sets `_fx`, `_fz`. */
  _find(x, z, r, reach, lawn) {
    for (let d = 0; d <= reach + 1e-6; d += 1.5) {
      const n = d === 0 ? 1 : Math.max(8, Math.round((d * 6.283) / 2));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 6.283 + d * 0.37;
        const px = x + Math.cos(a) * d;
        const pz = z + Math.sin(a) * d;
        if (this._clear(px, pz, r, lawn)) {
          this._fx = px;
          this._fz = pz;
          return true;
        }
      }
    }
    return false;
  }

  /** Metres of free ground from a point along a direction (0.5 m steps). */
  _run(x, z, dx, dz, max) {
    let d = 0;
    while (d < max && this._free(x + dx * (d + 0.5), z + dz * (d + 0.5))) d += 0.5;
    return d;
  }

  /** Every place of a kind within `r`, those near the player first (a scene's figures may run out on the way). */
  _placesByRing(kind, r, fn) {
    const c = this.c;
    for (let ring = 0; ring < DOOR_RINGS.length - 1; ring++) {
      const lo = DOOR_RINGS[ring];
      const hi = DOOR_RINGS[ring + 1];
      if (lo >= r) break;
      c.places.forEach(kind, c.cx, c.cz, r, (x, z, a, b, t, k) => {
        const d = hyp(x - c.cx, z - c.cz);
        if (d >= lo && d < hi) fn(x, z, a, b, t, k);
      });
    }
  }

  /** Are the tiles round a point read (a layout made earlier would miss ground)? */
  _read(x, z, r = 30) {
    const P = this.c.places;
    const g = this._ground;
    if (g && typeof g.isLoaded === 'function' && !g.isLoaded(x, z)) return false;
    return P.hasTile(x, z) && P.hasTile(x + r, z) && P.hasTile(x - r, z) && P.hasTile(x, z + r) && P.hasTile(x, z - r);
  }

  /**
   * A layout made once: `make()` returns it, null where there is no room, or undefined when the place is not
   * ready to be judged (asked again after a while). Not made while tiles miss.
   */
  _layout(key, x, z, make, r) {
    let lay = this.cache.get(key);
    if (lay !== undefined) return lay;
    const now = this.c._time;
    if (this._none.get(key) > now - 40) return null;
    if (!this._read(x, z, r)) return null;
    if (this.cache.size > 3000) {
      this.cache.clear();
      this._descTaken.clear();
    }
    lay = make();
    if (lay === undefined) {
      if (this._none.size > 4000) this._none.clear();
      this._none.set(key, now);
      return null;
    }
    lay = lay || null;
    this.cache.set(key, lay);
    return lay;
  }

  _near(x, z, extra = 0) {
    const c = this.c;
    const dx = x - c.cx;
    const dz = z - c.cz;
    const r = c.radius + extra;
    return dx * dx + dz * dz < r * r;
  }

  /* --------------------------------------------------------------------------- asking and showing */

  /** Ask the crowd for a figure. `o`: `{ hold, gear, seat, y, seatY, life, kind, sitting, female }`. */
  _spot(key, role, x, z, yaw, o) {
    if (!this._near(x, z)) return false;
    if (this._budget <= 0) return false;
    this._budget--;
    this.n++;
    this._wantFn(key, () => ({ type: WHY_SCENE, role, x, z, yaw, ...o }));
    return true;
  }

  _show(it) {
    if (!this._near(it.x, it.z, 40)) return;
    if (it.kind === GEAR.SCOOTER && !it.left && this.scootersTaken.size && this.scootersTaken.has(spotKey(it))) return;
    if (!(it.y === it.y)) it.y = this.c._heightAt(it.x, it.z);
    this.list[this.listN++] = it;
  }

  _showAll(items) {
    for (let k = 0; k < items.length; k++) this._show(items[k]);
  }

  _ghost(x, z) {
    if (this.ghostN >= GHOST_MAX) return;
    const dx = x - this.c.cx;
    const dz = z - this.c.cz;
    if (dx * dx + dz * dz > 90 * 90) return;
    this.ghosts[this.ghostN * 2] = x;
    this.ghosts[this.ghostN * 2 + 1] = z;
    this.ghostN++;
  }

  /**
   * Called from `Crowd._rebuildFixed`: ask for the figures of the scenes round the player and list the things.
   * @param {(key: string, make: () => Object) => void} want
   * @param {number} dens the density setting with the near boost
   * @returns {number} figures asked for
   */
  want(want, dens) {
    const c = this.c;
    this._wantFn = want;
    const g = c.ctx.world && c.ctx.world.ground;
    this._ground = g && typeof g.heightAt === 'function' ? g : null;
    this.n = 0;
    this.listN = 0;
    this.ghostN = 0;
    this._acts.length = 0;
    this._lines.length = 0;
    this._parAt.length = 0;
    this._coupleN = 0;
    const k = this.counts;
    for (const q in k) k[q] = 0;
    if (!c.places || this.share <= 0) {
      this._glowsOut();
      this._sounds();
      return 0;
    }
    if (c.places.version !== this._placesVersion) {
      // new tiles: the layouts that found no room may find it now
      this._placesVersion = c.places.version;
      for (const [key, v] of this.cache) if (v === null) this.cache.delete(key);
    }
    this._dens = Math.min(1.3, dens * 1.6) * this.share;
    this._min = (c.day * 24 + c.hour) * 60;
    // the scenes take at most this many of the crowd's figures; the bridge watchers another third
    const cap = Math.floor(c.maxAgents * 0.45);
    let n0 = 0;
    const scene = (name, fn, budget) => {
      this._budget = Math.min(budget, cap - this.n);
      fn.call(this);
      k[name] = this.n - n0;
      n0 = this.n;
    };
    scene('feast', () => this.feast.want(), 330);
    scene('music', this._music, 120);
    scene('art', this._art, 40);
    scene('stalls', this._stalls, 70);
    scene('wedding', this._weddings, 60);
    scene('queue', this._queues, 130);
    scene('gather', this._gatherings, 70);
    scene('steps', this._steps, 100);
    scene('fish', this._fishers, 30);
    scene('terrace', this._terraces, 90);
    scene('smoke', this._smokers, 50);
    scene('bark', this._barkers, 40);
    scene('touts', this._touts, 16);
    scene('lawn', this._lawns, 64);
    this._budget = Math.floor(c.maxAgents * 0.35);
    this._watchers();
    k.watch = this.n - n0;
    this._scooters();
    this._glowsOut();
    this._sounds();
    return this.n;
  }

  /** After the crowd has settled its spots: which of them hold something. */
  collect(list) {
    const h = this.held;
    h.length = 0;
    for (let k = 0; k < list.length; k++) if (list[k].gear && (list[k].wanted || list[k].agent >= 0)) h.push(list[k]);
  }

  /* ------------------------------------------------------------------------------------- musicians */

  _musicHours() {
    const c = this.c;
    const h = c.hour;
    const late = whiteNights(c.day) ? 25 : 23;
    const hh = h < 5 ? h + 24 : h;
    return hh >= 12 && hh < late ? hh : -1;
  }

  _music() {
    const c = this.c;
    const W = c.weather;
    const hh = this._musicHours();
    if (hh < 0 || W.rain > 0.25 || W.snow > 0.3 || W.temp < -5) return;
    const P = c.places;
    const fig = c.demand.figures;
    const day = c.day;
    for (const s of this.sites.music) {
      const x = s.at[0];
      const z = -s.at[1];
      if (!this._near(x, z, 20)) continue;
      if (s.notWithWeddings && (c.demand.weekday === 4 || c.demand.weekday === 5) && hh < 18) continue;
      // in the cold months only a few of the spots have anybody on a given day
      if (hashFloat('music-day', s.id, day) >= Math.min(1, fig * 1.25)) continue;
      const band = s.band !== undefined && hh >= s.band && fig >= 0.6 && hashFloat('music-band', s.id, day) < 0.8;
      // a fire show once it is dark, on warm evenings
      const env = c.ctx && c.ctx.env;
      const fire = !!s.fire && hh >= 21 && fig >= 0.6 && W.temp >= 9 && !!env && env.night > 0.35 && hashFloat('music-fire', s.id, day) < 0.8;
      this._act(`m:${s.id}`, x, z, s.find || 8, s.acts, band, fire ? s.fire : band ? s.bandCrowd : s.crowd, hh, !!s.lawn, 0, fire);
    }
    // the mapped busking spots and the metro doors
    P.forEach(PLACE.BUSK, c.cx, c.cz, c.radius, (x, z, a, b, t, k) => {
      if (hashFloat('busk-day', t.key, k, day) >= Math.min(1, fig * 1.1)) return;
      this._act(`mb:${t.key}:${k}`, x, z, 6, 'gvsa', false, [3, 8], hh, false);
    });
    P.forEach(PLACE.SUBWAY, c.cx, c.cz, c.radius, (x, z, a, b, t, k) => {
      if (hashFloat('metro-music', t.key, k, day) >= 0.35 * (0.4 + 0.6 * fig)) return;
      this._act(`mm:${t.key}:${k}`, x, z, 7, 'agfgaf', false, [0, 4], hh, false, 3.5);
    });
  }

  /**
   * One act: who plays now (a set of 40-60 min in every 70), the case, the listeners.
   * `away`: keep this far from the nominal point (a door).
   */
  _act(id, x0, z0, reach, acts, band, crowd, hh, lawn, away = 0, fire = false) {
    const c = this.c;
    const lay = this._layout(id, x0, z0, () => this._actLayout(id, x0, z0, reach, lawn, away), 20);
    if (!lay) return;
    const off = hashFloat('music-off', id) * 70;
    const t = (hh - 12) * 60 + off;
    const cyc = Math.floor(t / 70);
    const within = t - cyc * 70;
    if (within > 40 + 20 * hashFloat('music-set', id, c.day, cyc)) return; // between two sets
    const key = `${id}:${c.day}:${cyc}`;
    const fx = lay.fx;
    const fz = lay.fz;
    const yaw = lay.yaw;
    const u = hashFloat('music-act', id, c.day, cyc);
    let sound;
    if (fire) {
      // one swings burning balls on chains, two bowls of fire mark the ring, the other waits behind for his turn
      const rx = -fz;
      const rz = fx;
      this._spot(`${key}:f`, ROLE.FIRE, lay.x, lay.z, yaw, { hold: true, gear: [held(GEAR.FIRE, VARIANT.FIRE_POI, 0xffffff, undefined, 0, 0, 0, { sync: true })] });
      if (!lay.fire) {
        lay.fire = [
          item(GEAR.FIRE, lay.x - rx * 1.9 + fx * 0.9, lay.z - rz * 1.9 + fz * 0.9, yaw, VARIANT.FIRE_BOWL),
          item(GEAR.FIRE, lay.x + rx * 1.9 + fx * 0.9, lay.z + rz * 1.9 + fz * 0.9, yaw, VARIANT.FIRE_BOWL),
          item(GEAR.MUSIC, lay.x + fx * 1.7, lay.z + fz * 1.7, yaw, VARIANT.MUSIC_HAT, pick(STOOL, u), pick(CASE, u)),
        ];
      }
      this._showAll(lay.fire);
      this._ghost(lay.fire[0].x, lay.fire[0].z);
      this._ghost(lay.fire[1].x, lay.fire[1].z);
      // its light on the ground and on the ring of people
      this._glow(`fire:${key}`, lay.x + fx * 0.4, lay.z + fz * 0.4, 1.2, 0xff9a48, 34, 11);
      sound = 'busker.band';
    } else if (band) {
      // a singer in front, the guitar to one side, the drummer behind on a stool, an amplifier
      const rx = -fz;
      const rz = fx;
      const gx = lay.x - rx * 1.35 - fx * 0.2;
      const gz = lay.z - rz * 1.35 - fz * 0.2;
      const dx = lay.x + rx * 0.9 - fx * 1.5;
      const dz = lay.z + rz * 0.9 - fz * 1.5;
      this._spot(`${key}:s`, ROLE.SINGER, lay.x, lay.z, yaw, { hold: true });
      this._spot(`${key}:g`, ROLE.GUITARIST, gx, gz, yaw + 0.25, { hold: true, gear: [held(GEAR.MUSIC, VARIANT.MUSIC_GUITAR, pick(WOOD, u))] });
      this._spot(`${key}:d`, ROLE.DRUMMER, dx, dz, yaw - 0.15, { hold: true, sitting: true });
      if (!lay.band) {
        lay.band = [
          item(GEAR.MUSIC, dx, dz, yaw - 0.15, VARIANT.MUSIC_DRUMS),
          item(GEAR.SMALL, dx, dz, yaw - 0.15, VARIANT.SMALL_STOOL, pick(STOOL, u)),
          item(GEAR.MUSIC, lay.x - rx * 0.55 - fx * 0.15, lay.z - rz * 0.55 - fz * 0.15, yaw, VARIANT.MUSIC_AMP),
          item(GEAR.MUSIC, lay.x + fx * 1.6, lay.z + fz * 1.6, yaw, VARIANT.MUSIC_CASE, 0xffffff, pick(CASE, u)),
        ];
      }
      this._showAll(lay.band);
      sound = 'busker.band';
    } else {
      const a = ACTS[acts[Math.floor(u * acts.length) % acts.length]] || ACTS.g;
      const sitting = a.role === ROLE.ACCORDIONIST && hashFloat('music-sit', id, c.day, cyc) < 0.6;
      const tint = pick(a.tints, hashFloat('music-tint', id, c.day, cyc));
      this._spot(`${key}:p`, a.role, lay.x, lay.z, yaw, { hold: true, sitting, variant: a.variant, gear: [held(GEAR.MUSIC, a.aux, tint, undefined, 0, 0, 0, { sync: true })] });
      if (a.more) {
        for (let m = 0; m < a.more.length; m++) {
          const e = a.more[m];
          this._spot(`${key}:p${m}`, a.role, lay.x - fz * e.r + fx * e.f, lay.z + fx * e.r + fz * e.f, yaw + e.turn, { hold: true, variant: e.variant, gear: [held(GEAR.MUSIC, e.aux, tint, undefined, 0, 0, 0, { sync: true })] });
        }
      }
      let solo = lay.solo;
      if (!solo || solo.key !== key) {
        solo = lay.solo = { key, items: [item(GEAR.MUSIC, lay.x + fx * 1.5, lay.z + fz * 1.5, yaw, a.kase, pick(STOOL, u), pick(CASE, u))] };
        if (sitting) solo.items.push(item(GEAR.SMALL, lay.x, lay.z, yaw, VARIANT.SMALL_STOOL, pick(STOOL, u)));
      }
      this._showAll(solo.items);
      sound = a.sound;
    }
    this._ghost(lay.x + fx * 1.5, lay.z + fz * 1.5);
    this._acts.push(sound, lay.x, lay.z);
    // the listeners: more in the evening, tourists' months, coming and going every few minutes
    const eve = hh >= 18 ? 1 : hh >= 15 ? 0.6 : 0.35;
    const n = Math.min(lay.listen.length / 3, Math.round(lerp(crowd[0], crowd[1], eve * c.demand.figures) * this._dens * (band ? 0.45 : 1)));
    for (let m = 0; m < n; m++) {
      const life = 3 + 6 * hashFloat('listen-life', id, m);
      const sl = Math.floor((this._min + hashFloat('listen-off', id, m) * life) / life);
      this._spot(`${id}:L${m}:${sl}`, ROLE.LISTENER, lay.listen[m * 3], lay.listen[m * 3 + 1], lay.listen[m * 3 + 2], { life: life * 60 + 30 });
    }
  }

  _actLayout(id, x0, z0, reach, lawn, away) {
    const c = this.c;
    let found = false;
    if (away > 0) {
      // round a door: 3-6 m out, on open pavement
      for (let q = 0; q < 12 && !found; q++) {
        const a = hashFloat('act-a', id, q) * 6.283;
        const r = away + hashFloat('act-r', id, q) * 2.5;
        if (this._clear(x0 + Math.cos(a) * r, z0 + Math.sin(a) * r, 1.3, false)) {
          this._fx = x0 + Math.cos(a) * r;
          this._fz = z0 + Math.sin(a) * r;
          found = true;
        }
      }
    } else found = this._find(x0, z0, 1.6, reach, lawn);
    if (!found) return null;
    const x = this._fx;
    const z = this._fz;
    // facing where there is the most room for an audience
    let best = -1;
    let fx = 0;
    let fz = 1;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 6.283;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      // (a wall behind the back is best; on an open square: facing south, the light on the face)
      const room = this._run(x, z, dx, dz, 9) + 0.5 * (this._run(x, z, Math.cos(a + 0.5), Math.sin(a + 0.5), 7) + this._run(x, z, Math.cos(a - 0.5), Math.sin(a - 0.5), 7)) - 0.7 * this._run(x, z, -dx, -dz, 14) + 0.5 * dz;
      if (room > best) {
        best = room;
        fx = dx;
        fz = dz;
      }
    }
    const yaw = yawOf(fx, fz);
    // places for the listeners: rows of an arc in front, each on free ground, facing the player of the act
    const listen = [];
    const rows = [3.2, 4.3, 5.4, 6.5];
    for (let r = 0; r < rows.length; r++) {
      const rad = rows[r];
      const n = Math.floor((rad * 2.4) / 0.85);
      for (let q = 0; q < n; q++) {
        // from the middle outwards
        const side = q & 1 ? 1 : -1;
        const a = side * Math.ceil(q / 2) * (0.85 / rad) + (r & 1 ? 0.42 / rad : 0);
        if (Math.abs(a) > 1.2) continue;
        const dx = fx * Math.cos(a) - fz * Math.sin(a);
        const dz = fz * Math.cos(a) + fx * Math.sin(a);
        const jr = rad + (hashFloat('listen-r', id, r, q) - 0.5) * 0.5;
        const px = x + dx * jr;
        const pz = z + dz * jr;
        if (!this._free(px, pz) || !this._free(px + dx * 0.4, pz + dz * 0.4)) continue;
        listen.push(px, pz, yawOf(-dx, -dz) + (hashFloat('listen-y', id, r, q) - 0.5) * 0.35);
      }
    }
    return { x, z, fx, fz, yaw, listen, solo: null, band: null, fire: null };
  }

  /** The sound of the nearest act: a loop when the audio system knows the name (it is silent otherwise). */
  _sounds() {
    const c = this.c;
    const A = c.ctx && c.ctx.audio;
    let name = null;
    let bx = 0;
    let bz = 0;
    let best = 70 * 70;
    for (let k = 0; k < this._acts.length; k += 3) {
      const dx = this._acts[k + 1] - c.px;
      const dz = this._acts[k + 2] - c.pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) {
        best = d2;
        name = this._acts[k];
        bx = this._acts[k + 1];
        bz = this._acts[k + 2];
      }
    }
    const s = this._sound;
    if (s && (s.name !== name || s.x !== bx || s.z !== bz)) {
      try {
        if (s.handle && typeof s.handle.stop === 'function') s.handle.stop(1.5);
      } catch (err) {
        /* the audio system went away */
      }
      this._sound = null;
    }
    if (!name || this._sound || !A || typeof A.has !== 'function' || typeof A.loopOn !== 'function') return;
    try {
      if (!A.has(name)) return;
      this._soundPos.x = bx;
      this._soundPos.y = c._heightAt(bx, bz) + 1.2;
      this._soundPos.z = bz;
      this._sound = { name, x: bx, z: bz, handle: A.loopOn(name, this._soundPos, { gain: 0.8 }) };
    } catch (err) {
      this._sound = null;
    }
  }

  /* --------------------------------------------------------------------------------------- artists */

  _art() {
    const c = this.c;
    const W = c.weather;
    const h = c.hour;
    if (h < 11 || h >= 21 || W.rain > 0.2 || W.snow > 0.1 || W.temp < 3) return;
    const fig = c.demand.figures;
    for (const s of this.sites.art) {
      const x0 = s.at[0];
      const z0 = -s.at[1];
      if (!this._near(x0 + s.dir[0] * s.len * 0.5, z0 - s.dir[1] * s.len * 0.5, s.len)) continue;
      const lay = this._layout(`art:${s.id}`, x0 + s.dir[0] * s.len * 0.5, z0 - s.dir[1] * s.len * 0.5, () => this._artLayout(s), s.len * 0.5 + 20);
      if (!lay) continue;
      const n = lerp(s.n[0], s.n[1], (fig - 0.4) / 0.6) * (fig < 0.3 ? 0 : 1) * (h < 12 || h >= 20 ? 0.6 : 1);
      const p = n / lay.length;
      for (let q = 0; q < lay.length; q++) {
        if (hashFloat('art-on', s.id, q, c.day) >= p) continue;
        const st = lay[q];
        this._showAll(st.items);
        this._ghost(st.ex, st.ez);
        this._ghost(st.items[1].x, st.items[1].z);
        this._spot(`art:${s.id}:${q}:${c.day}`, ROLE.ARTIST, st.ax, st.az, st.ayaw, { hold: true });
        // someone sits for a portrait a third of the time
        const sl = Math.floor(this._min / 20);
        if (st.model && hashFloat('art-model', s.id, q, sl) < 0.33) {
          this._show(st.model);
          this._spot(`art:${s.id}:${q}:m${sl}`, ROLE.SITTER, st.model.x, st.model.z, st.myaw, { hold: true, kind: hashFloat('art-mk', s.id, q, sl) < 0.7 ? KIND.TOURIST : KIND.RESIDENT });
        }
      }
    }
  }

  /** Stations along a row: a board of finished work facing the public, the artist on a stool at the easel. */
  _artLayout(s) {
    const out = [];
    const tx = s.dir[0];
    const tz = -s.dir[1];
    const fx = s.face[0];
    const fz = -s.face[1];
    const x0 = s.at[0];
    const z0 = -s.at[1];
    const face = yawOf(fx, fz);
    for (let q = 0; q * 2.5 <= s.len; q++) {
      const px = x0 + tx * q * 2.5;
      const pz = z0 + tz * q * 2.5;
      if (!this._clear(px, pz, 0.8) || !this._clear(px + tx * 1.3, pz + tz * 1.3, 0.8)) continue;
      const u = hashFloat('art-u', s.id, q);
      // the artist beside the board, half turned to the easel
      const ax = px + tx * 1.35 - fx * 0.1;
      const az = pz + tz * 1.35 - fz * 0.1;
      const turn = 0.5 + 0.3 * u;
      const ayaw = face - turn;
      const dx = Math.sin(ayaw);
      const dz = -Math.cos(ayaw);
      const ex = ax + dx * 0.85;
      const ez = az + dz * 0.85;
      const items = [
        item(GEAR.EASEL, px, pz, face + (u - 0.5) * 0.3, u < 0.6 ? VARIANT.EASEL_PORTRAITS : VARIANT.EASEL_VIEWS, 0xffffff, pick([0x2a2d33, 0x3a2a22, 0x1f2a44, 0x2b2c2f], u)),
        item(GEAR.EASEL, ex, ez, ayaw + Math.PI, VARIANT.EASEL_WORK),
        item(GEAR.SMALL, ax, az, ayaw, VARIANT.SMALL_STOOL, pick(STOOL, u)),
      ];
      // (other pictures on every board: goods.js)
      items[0].phase = hashFloat('art-g', s.id, q);
      items[1].phase = hashFloat('art-w', s.id, q);
      // the sitter's stool before the artist, towards the public
      const mx = ax + fx * 1.5 + tx * 0.5;
      const mz = az + fz * 1.5 + tz * 0.5;
      let model = null;
      let myaw = 0;
      if (this._clear(mx, mz, 0.5)) {
        myaw = yawOf(ax - mx, az - mz);
        model = item(GEAR.SMALL, mx, mz, myaw, VARIANT.SMALL_STOOL, pick(STOOL, 1 - u));
      }
      out.push({ items, ax, az, ayaw, ex, ez, model, myaw });
    }
    return out.length ? out : null;
  }

  /* ---------------------------------------------------------------------------------------- stalls */

  _stalls() {
    const c = this.c;
    const W = c.weather;
    const h = c.hour;
    const late = whiteNights(c.day) ? 22 : 20;
    if (h < 10 || h >= late || W.temp < -12) return;
    const fig = c.demand.figures;
    const wet = W.rain > 0.5 || W.snow > 0.5 ? 0.5 : 1;
    for (const s of this.sites.stalls) {
      const x0 = s.at[0];
      const z0 = -s.at[1];
      const mx = x0 + s.dir[0] * s.len * 0.5;
      const mz = z0 - s.dir[1] * s.len * 0.5;
      if (!this._near(mx, mz, s.len)) continue;
      const lay = this._layout(`stall:${s.id}`, mx, mz, () => this._stallLayout(s), s.len * 0.5 + 20);
      if (!lay) continue;
      const n = lerp(s.n[0], s.n[1], (fig - 0.2) / 0.8) * wet;
      const p = n / lay.length;
      for (let q = 0; q < lay.length; q++) {
        if (hashFloat('stall-on', s.id, q, c.day) >= p) continue;
        const st = lay[q];
        this._show(st.item);
        this._ghost(st.item.x + st.tx * 0.6, st.item.z + st.tz * 0.6);
        this._ghost(st.item.x - st.tx * 0.6, st.item.z - st.tz * 0.6);
        this._spot(`stall:${s.id}:${q}:${c.day}`, ROLE.VENDOR, st.vx, st.vz, st.yaw + (hashFloat('stall-vy', s.id, q) - 0.5) * 0.6, { hold: true });
        // people looking at the goods
        const sl = Math.floor(this._min / 3);
        for (let m = 0; m < 2; m++) {
          if (hashFloat('stall-b', s.id, q, m, sl) >= 0.3 * this._dens * wet * (0.4 + 0.6 * fig)) continue;
          const o = (m ? 0.55 : -0.5) + (hashFloat('stall-bo', s.id, q, m, sl) - 0.5) * 0.3;
          const bx = st.item.x + st.fx * 1.15 + st.tx * o;
          const bz = st.item.z + st.fz * 1.15 + st.tz * o;
          if (!this._free(bx, bz)) continue;
          this._spot(`stall:${s.id}:${q}:b${m}:${sl}`, ROLE.LISTENER, bx, bz, st.yaw + Math.PI + (m ? -0.2 : 0.2), { life: 60 + 150 * hashFloat('stall-bl', s.id, q, m, sl), kind: KIND.TOURIST });
        }
      }
    }
  }

  _stallLayout(s) {
    const out = [];
    const tx = s.dir[0];
    const tz = -s.dir[1];
    const fx = s.face[0];
    const fz = -s.face[1];
    const yaw = yawOf(fx, fz);
    for (let q = 0; q * 3.3 <= s.len; q++) {
      const px = s.at[0] + tx * q * 3.3;
      const pz = -s.at[1] + tz * q * 3.3;
      // the table, the vendor behind it and the buyers in front stand on free ground
      if (!this._clear(px, pz, 1.1) || !this._free(px - fx * 1.0, pz - fz * 1.0) || !this._free(px + fx * 1.6, pz + fz * 1.6)) continue;
      const u = hashFloat('stall-u', s.id, q);
      const v = hashFloat('stall-v', s.id, q);
      const it = item(GEAR.STALL, px, pz, yaw + (u - 0.5) * 0.12, v < 0.6 ? VARIANT.STALL_TABLE : VARIANT.STALL_TENT, pick(STALL_A, u), pick(STALL_B, v));
      it.phase = hashFloat('stall-g', s.id, q); // (other goods on every stall: goods.js)
      out.push({ item: it, tx, tz, fx, fz, yaw, vx: px - fx * 0.9 + tx * (v - 0.5) * 0.8, vz: pz - fz * 0.9 + tz * (v - 0.5) * 0.8 });
    }
    return out.length ? out : null;
  }

  /* ---------------------------------------------------------------------------------------- lawns */

  /** Grass under a disc: the centre and six points of the rim. */
  _onLawn(x, z, r) {
    const P = this.c.places;
    if (P.blockedAt(x, z) !== BLOCK.LAWN) return false;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      if (P.blockedAt(x + Math.cos(a) * r, z + Math.sin(a) * r) !== BLOCK.LAWN) return false;
    }
    return true;
  }

  /**
   * Circles of friends on the grass (life.md 6.5 "people sitting": the lawns of the Field of Mars and of New
   * Holland, circles of 3-8): on warm dry days, most of them in the evening. The lawn is cut into cells; a cell
   * holds a circle or not for the day, the nearest cells are asked first.
   */
  _lawns() {
    const c = this.c;
    const W = c.weather;
    const h = c.hour;
    if (W.temp < 14 || W.rain > 0.05 || W.snow > 0.01 || h < 11 || h >= 23.5) return;
    const share = (W.temp >= 20 ? 1 : 0.3 + ((W.temp - 14) / 6) * 0.7) * (h >= 17 && h < 22.5 ? 1 : 0.55) * (c.demand.weekend ? 1.2 : 1) * Math.min(1.2, c.demand.sitting) * this._dens;
    for (const s of this.sites.lawns) {
      const e0 = s.box[0];
      const n0 = s.box[1];
      const ni = Math.ceil((s.box[2] - e0) / LAWN_CELL);
      const nj = Math.ceil((s.box[3] - n0) / LAWN_CELL);
      const ci = Math.floor((c.px - e0) / LAWN_CELL);
      const cj = Math.floor((-c.pz - n0) / LAWN_CELL);
      if (ci < -LAWN_RINGS || cj < -LAWN_RINGS || ci >= ni + LAWN_RINGS || cj >= nj + LAWN_RINGS) continue;
      for (let ring = 0; ring <= LAWN_RINGS && this._budget > 0; ring++) {
        for (let dj = -ring; dj <= ring; dj++) {
          for (let di = -ring; di <= ring; di++) {
            if (Math.max(Math.abs(di), Math.abs(dj)) !== ring) continue;
            const i = ci + di;
            const j = cj + dj;
            if (i < 0 || j < 0 || i >= ni || j >= nj) continue;
            if (hashFloat('lawn', s.id, i, j, c.day) >= s.p * share) continue;
            const x0 = e0 + (i + 0.2 + 0.6 * hashFloat('lawn-x', s.id, i, j, c.day)) * LAWN_CELL;
            const z0 = -(n0 + (j + 0.2 + 0.6 * hashFloat('lawn-z', s.id, i, j, c.day)) * LAWN_CELL);
            if (!this._near(x0, z0, 4)) continue;
            const lay = this._layout(`lawn:${s.id}:${i}:${j}:${c.day}`, x0, z0, () => (this._onLawn(x0, z0, 2.3) ? { x: x0, z: z0 } : null), 6);
            if (!lay) continue;
            const n = 3 + Math.min(5, Math.floor(hashFloat('lawn-n', s.id, i, j, c.day) * 6));
            // (a whole circle or none)
            if (this._budget < n) continue;
            const rad = 0.5 + 0.16 * n;
            const a0 = hashFloat('lawn-a', s.id, i, j, c.day) * 6.2832;
            for (let m = 0; m < n; m++) {
              const a = a0 + (m / n) * 6.2832 + (hashFloat('lawn-j', s.id, i, j, m) - 0.5) * 0.35;
              // facing the middle, give or take
              const yaw = a + Math.PI + (hashFloat('lawn-y', s.id, i, j, m) - 0.5) * 0.7;
              this._spot(`lawn:${s.id}:${i}:${j}:${m}:${c.day}`, ROLE.STEP_SITTER, lay.x + Math.sin(a) * rad, lay.z - Math.cos(a) * rad, yaw, { hold: true, seat: lowSeat(0.04) });
            }
          }
        }
      }
    }
  }

  /* ---------------------------------------------------------------------------------------- touts */

  /**
   * The people who live off the visitors' photographs (life.md 6.5): somebody in a plush costume at a corner of
   * Nevsky or on Palace Square, waving; a handler with white doves on the arm and the shoulder, who now and then
   * sets one on a visitor's arm while a friend takes the picture.
   */
  _touts() {
    const c = this.c;
    const W = c.weather;
    const h = c.hour;
    const fig = c.demand.figures;
    if (h < 11 || h >= 21 || W.rain > 0.3) return;
    if (W.temp > -10) {
      for (const s of this.sites.plush) {
        // who came out today: most of them in summer, one in three in winter
        if (hashFloat('plush-on', s.id, c.day) > 0.3 + 0.6 * fig) continue;
        const x0 = s.at[0];
        const z0 = -s.at[1];
        if (!this._near(x0, z0, 10)) continue;
        const lay = this._layout(`plush:${s.id}`, x0, z0, () => (this._find(x0, z0, 0.9, s.find || 8, false) ? { x: this._fx, z: this._fz } : null), 12);
        if (!lay) continue;
        const v = Math.floor(hashFloat('plush-v', s.id, c.day) * 3) % 3;
        // turns to the people as they come: a new facing every half minute
        const yaw = yawOf(s.face[0], -s.face[1]) + (hashFloat('plush-y', s.id, Math.floor(this._min * 2)) - 0.5) * 1.6;
        const head = held(GEAR.SMALL, v === 0 ? VARIANT.SMALL_PLUSH_BEAR : VARIANT.SMALL_PLUSH_HORSE, PLUSH_HEAD[v][0], PLUSH_HEAD[v][1], 0, 1.61, 0.01);
        this._spot(`plush:${s.id}:${c.day}`, ROLE.PLUSH, lay.x, lay.z, yaw, { hold: true, variant: v, gear: [head] });
      }
    }
    if (h >= 20 || W.temp < 3 || W.rain > 0.1 || W.snow > 0.05 || fig < 0.3) return;
    for (const s of this.sites.doves) {
      if (hashFloat('dove-on', s.id, c.day) > 0.35 + 0.55 * fig) continue;
      const x0 = s.at[0];
      const z0 = -s.at[1];
      if (!this._near(x0, z0, 10)) continue;
      const lay = this._layout(`dove:${s.id}`, x0, z0, () => (this._find(x0, z0, 1.6, s.find || 9, false) ? { x: this._fx, z: this._fz } : null), 12);
      if (!lay) continue;
      const yaw = yawOf(s.face[0], -s.face[1]) + (hashFloat('dove-y', s.id, c.day) - 0.5) * 0.8;
      const fx = Math.sin(yaw);
      const fz = -Math.cos(yaw);
      // two or three birds: on the forearm, on the wrist, on the left shoulder. They sit on the arm as it lies
      // (its top 1.2 up, 0.15 to 0.17 out, the shoulder 1.45; the belly 0.033 above the feet), across it as birds
      // perch, not in each other
      const birds = [held(GEAR.SMALL, VARIANT.SMALL_DOVE, undefined, undefined, 0.158, 1.168, 0.27, { turn: 1.15 }), held(GEAR.SMALL, VARIANT.SMALL_DOVE, undefined, undefined, -0.155, 1.418, 0.0, { turn: -0.4 })];
      if (hashFloat('dove-3', s.id, c.day) < 0.6) birds.push(held(GEAR.SMALL, VARIANT.SMALL_DOVE, undefined, undefined, 0.16, 1.165, 0.42, { turn: -1.2 }));
      this._spot(`dove:${s.id}:${c.day}`, ROLE.DOVES, lay.x, lay.z, yaw, { hold: true, variant: 0, gear: birds });
      // a visitor with a dove on the arm, facing the friend who photographs
      const sl = Math.floor(this._min / 4);
      if (hashFloat('dove-g', s.id, sl) >= 0.55 * this._dens * (0.4 + 0.6 * fig)) continue;
      const gx = lay.x + fx * 1.0 + fz * 0.9;
      const gz = lay.z + fz * 1.0 - fx * 0.9;
      const px = gx + fx * 2.6;
      const pz = gz + fz * 2.6;
      if (!this._free(gx, gz) || !this._free(px, pz)) continue;
      const life = 70 + 110 * hashFloat('dove-l', s.id, sl);
      this._spot(`dove:${s.id}:g:${sl}`, ROLE.DOVES, gx, gz, yaw, { hold: true, variant: 1, kind: KIND.TOURIST, life, gear: [held(GEAR.SMALL, VARIANT.SMALL_DOVE, undefined, undefined, 0.158, 1.168, 0.32, { turn: 0.9 })] });
      this._spot(`dove:${s.id}:p:${sl}`, 0, px, pz, yaw + Math.PI, { photo: true, kind: KIND.TOURIST, life });
    }
  }

  /* --------------------------------------------------------------------------------------- barkers */

  /**
   * Boat-trip barkers (life.md 6.5): at every corner of the bridges of Nevsky a ticket booth with its back to
   * the parapet, an A-board with the route and 2-4 people calling the trips through megaphones; in the
   * navigation season, 10:00-23:00.
   */
  _barkers() {
    const c = this.c;
    const W = c.weather;
    const h = c.hour;
    if (c.day < BOAT_SEASON[0] || c.day > BOAT_SEASON[1] || h < 10 || h >= 23 || W.temp < 2 || W.snow > 0.3) return;
    const fig = c.demand.figures;
    const wet = W.rain > 0.4 ? 0.4 : 1;
    const late = h >= 21.5 ? 0.6 : 1;
    let callX = 0;
    let callZ = 0;
    let callD = 60 * 60;
    for (const s of this.sites.barkers) {
      const x0 = s.at[0];
      const z0 = -s.at[1];
      if (!this._near(x0, z0, 15)) continue;
      const lay = this._layout(`bark:${s.id}`, x0, z0, () => this._barkerLayout(s), 20);
      if (!lay) continue;
      this._show(lay.booth);
      this._ghost(lay.booth.x, lay.booth.z);
      if (lay.board) {
        this._show(lay.board);
        this._ghost(lay.board.x, lay.board.z);
      }
      const n = Math.min(lay.spots.length / 3, Math.max(1, Math.round(lerp(1.4, 3.6, (fig - 0.3) / 0.7) * wet * late)));
      for (let m = 0; m < n; m++) {
        const x = lay.spots[m * 3];
        const z = lay.spots[m * 3 + 1];
        // one calls through the megaphone, of the others half do and half hold it lowered and talk
        const mouth = m === 0 || hashFloat('bark-m', s.id, m, c.day) < 0.5;
        const tint = pick(MEGA, hashFloat('bark-t', s.id, m));
        const g = mouth ? held(GEAR.SMALL, VARIANT.SMALL_MEGAPHONE, tint, undefined, 0.03, 1.47, 0.3) : held(GEAR.SMALL, VARIANT.SMALL_MEGAPHONE, tint, undefined, 0.27, 0.76, 0.08, { pitch: -0.5 });
        const yaw = lay.spots[m * 3 + 2] + (hashFloat('bark-y', s.id, m, c.day) - 0.5) * 0.7;
        if (!this._spot(`bark:${s.id}:${m}:${c.day}`, ROLE.BARKER, x, z, yaw, { hold: true, variant: mouth ? 1 : 0, gear: [g] }) || !mouth) continue;
        const dx = x - c.px;
        const dz = z - c.pz;
        if (dx * dx + dz * dz < callD) {
          callD = dx * dx + dz * dz;
          callX = x;
          callZ = z;
        }
      }
      // somebody at the window now and then
      const sl = Math.floor(this._min / 3);
      for (let m = 0; m < 2; m++) {
        if (hashFloat('bark-b', s.id, m, sl) >= 0.35 * this._dens * wet * (0.4 + 0.6 * fig)) continue;
        const bx = lay.booth.x + lay.fx * (1.2 + 0.75 * m) + lay.tx * (m ? 0.4 : -0.1);
        const bz = lay.booth.z + lay.fz * (1.2 + 0.75 * m) + lay.tz * (m ? 0.4 : -0.1);
        if (!this._free(bx, bz)) continue;
        this._spot(`bark:${s.id}:b${m}:${sl}`, ROLE.QUEUER, bx, bz, lay.yaw + Math.PI + (m ? 0.2 : -0.1), { life: 50 + 120 * hashFloat('bark-bl', s.id, m, sl), kind: KIND.TOURIST });
      }
    }
    // the pitch through the megaphone every 15-25 s (life.md 11.2), from the nearest caller
    const A = c.ctx && c.ctx.audio;
    if (callD < 60 * 60 && c._time >= this._barkAt && A && typeof A.has === 'function' && typeof A.playAt === 'function') {
      this._barkAt = c._time + 15 + 10 * hashFloat('bark-s', Math.floor(c._time));
      try {
        if (A.has('voice.megaphone')) A.playAt('voice.megaphone', { x: callX, y: c._heightAt(callX, callZ) + 1.5, z: callZ });
      } catch (err) {
        /* the audio system went away */
      }
    }
  }

  _barkerLayout(s) {
    const fl = hyp(s.face[0], s.face[1]) || 1;
    const fx = s.face[0] / fl;
    const fz = -s.face[1] / fl;
    const tx = -fz;
    const tz = fx;
    if (!this._find(s.at[0], -s.at[1], 1.2, s.find || 9, false)) return null;
    let px = this._fx;
    let pz = this._fz;
    // back to the parapet: as far as the ground behind stays free (at most 8 m)
    for (let k = 0; k < 16 && this._clear(px - fx * 0.5, pz - fz * 0.5, 1.0); k++) {
      px -= fx * 0.5;
      pz -= fz * 0.5;
    }
    if (!this._free(px + fx * 1.7, pz + fz * 1.7)) return null;
    const yaw = yawOf(fx, fz);
    const u = hashFloat('bark-u', s.id);
    const v = hashFloat('bark-v', s.id);
    const booth = item(GEAR.STALL, px, pz, yaw, VARIANT.STALL_BOOTH, pick(BOOTH_A, u), pick(BOOTH_B, v));
    // the A-board beside the booth, a step forward, turned a little towards the people coming
    let board = null;
    for (const sd of u < 0.5 ? [1, -1] : [-1, 1]) {
      const bx = px + tx * sd * 1.45 + fx * 0.8;
      const bz = pz + tz * sd * 1.45 + fz * 0.8;
      if (!this._clear(bx, bz, 0.55)) continue;
      board = item(GEAR.SMALL, bx, bz, yaw + sd * 0.4, VARIANT.SMALL_ABOARD, pick(BOOTH_A, u));
      break;
    }
    // where the barkers stand: in front of the booth and to its sides, out towards the passers-by
    const spots = [];
    const cand = [2.4, -1.2, 3.5, 1.7, 2.1, 3.0, 4.4, -0.5, 1.6, -2.9, 5.2, 2.6];
    for (let q = 0; q < cand.length && spots.length < 12; q += 2) {
      const sx = px + fx * cand[q] + tx * cand[q + 1];
      const sz = pz + fz * cand[q] + tz * cand[q + 1];
      if (!this._clear(sx, sz, 0.45)) continue;
      if (board && hyp(sx - board.x, sz - board.z) < 0.9) continue;
      // facing away from the booth, half way to straight ahead
      const dx = sx - px + fx * 2.5;
      const dz = sz - pz + fz * 2.5;
      spots.push(sx, sz, yawOf(dx, dz));
    }
    if (!spots.length) return null;
    return { booth, board, spots, fx, fz, tx, tz, yaw };
  }

  /* ---------------------------------------------------------------------------------------- queues */

  _queues() {
    const c = this.c;
    const W = c.weather;
    const fig = c.demand.figures;
    const h = c.hour;
    const run = (id, x, z, dx, dz, n01, hours, shut, door, most = 110, path = null) => {
      if (h < hours[0] || h >= hours[1] || c.demand.weekday === shut) return;
      const lay = this._layout(`queue:${id}`, x, z, () => this._queueLayout(id, x, z, dx, dz, Math.min(110, n01[1]), path), 60);
      if (!lay) return;
      const peak = Math.min(1, (h - hours[0]) / 1, 0.2 + (hours[1] - h) / 2);
      const wet = W.rain > 0.5 ? 0.6 : 1;
      const n = Math.min(most, lay.length / 3, Math.round(lerp(n01[0], n01[1], fig * 0.5 * (c.demand.weekend ? 1.3 : 1)) * peak * wet * this._dens * 0.6));
      for (let m = 0; m < n; m++) this._spot(`queue:${id}:${m}:${c.day}`, ROLE.QUEUER, lay[m * 3], lay[m * 3 + 1], lay[m * 3 + 2], { life: 1e9 });
      this._lines.push({ id, key: `queue:${id}:`, day: c.day, n, dx, dz, door });
    };
    // two long queues in one view share the people (the Hermitage's, at the gates and in the Great Courtyard): the
    // nearer one the most
    let first = null;
    let best = Infinity;
    let lines = 0;
    for (const s of this.sites.queues) {
      if (!this._near(s.at[0], -s.at[1], 60)) continue;
      lines++;
      const d = hyp(s.at[0] - c.cx, -s.at[1] - c.cz);
      if (d < best) {
        best = d;
        first = s;
      }
    }
    const all = this._budget;
    for (const s of this.sites.queues) {
      const x = s.at[0];
      const z = -s.at[1];
      if (!this._near(x, z, 60)) continue;
      run(s.id, x, z, s.dir[0], -s.dir[1], s.n, s.hours, s.shut, null, lines < 2 ? 110 : Math.floor(all * (s === first ? 0.62 : 0.38)), s.path || null);
    }
    for (const s of this.sites.queueNames) {
      if (!this._near(s.near[0], -s.near[1], s.within)) continue;
      c.places.forEach(PLACE.CAFE, c.cx, c.cz, c.radius, (x, z, a, b, t, k) => {
        const name = (t.names[PLACE.CAFE] && t.names[PLACE.CAFE][k]) || '';
        if (!name.toLowerCase().includes(s.match)) return;
        if (hyp(x - s.near[0], z + s.near[1]) > s.within) return;
        const f = this._facade(`qf:${t.key}:${k}`, x, z);
        if (!f) return;
        // out of the door and along the wall
        const sg = hashFloat('queue-side', t.key, k) < 0.5 ? 1 : -1;
        run(`cafe:${t.key}:${k}`, f.x + f.nx * 1.0, f.z + f.nz * 1.0, -f.nz * sg, f.nx * sg, s.n, s.hours, -1, f);
      });
    }
  }

  /**
   * The queues move up (life.md 6.5: 2-3 m every 20-40 s): called a few times a second, works when one is due.
   */
  shuffle() {
    const now = this.c._time;
    for (const l of this._lines) {
      const at = this._lineAt.get(l.id);
      const pause = 20 + 20 * hashFloat('queue-w', l.id, Math.floor(now));
      if (at === undefined || at > now + 60) this._lineAt.set(l.id, now + pause * 0.4);
      else if (now >= at) {
        this._lineAt.set(l.id, now + pause);
        this._moveUp(l);
      }
    }
  }

  /** Three go in at the head, the rest close the gaps one after another, passers-by join the end. */
  _moveUp(l) {
    const c = this.c;
    const row = this._row;
    row.length = 0;
    let full = 0;
    for (let m = 0; m < l.n; m++) {
      const f = c.fixed.get(`${l.key}${m}:${l.day}`);
      if (!f || !f.wanted) continue;
      row.push(f);
      if (f.agent >= 0) full++;
    }
    if (full < 4) return;
    // where they go: the door of the cafe, or the first wall or gate before the head; at a kiosk nothing, they walk off
    let tx = NaN;
    let tz = NaN;
    const head = row[0];
    if (l.door) {
      tx = l.door.x - l.door.nx * 0.3;
      tz = l.door.z - l.door.nz * 0.3;
    } else {
      for (let d = 1; d <= 9 && !(tx === tx); d += 0.5) {
        if (this._free(head.x - l.dx * d, head.z - l.dz * d)) continue;
        tx = head.x - l.dx * d;
        tz = head.z - l.dz * d;
      }
    }
    // (a queue that nobody has joined for a while waits: it does not melt away before the eyes)
    let serve = full > row.length * 0.75 ? 3 : 0;
    let w = 0;
    for (let m = 0; m < row.length; m++) {
      const i = row[m].agent;
      if (i < 0) continue;
      if (serve > 0) {
        serve--;
        c.leavePlace(i, tx, tz);
        continue;
      }
      const f = row[w++];
      if (f === row[m]) continue;
      row[m].agent = -1;
      c.takePlace(i, f, 0.3 + w * 0.13);
    }
    for (let k = 0; k < 3 && w < row.length; k++, w++) if (!c.recruit(row[w], 14)) break;
    row.length = 0;
  }

  /**
   * The places of a queue: from the head along `(dx, dz)`, one behind the other at 0.6-0.8 m, now and then two
   * abreast; where the ground ends the line folds back beside itself. `path` (planar e, n points from the head, city module): the line
   * follows this course and does not fold.
   */
  _queueLayout(id, x0, z0, dx, dz, max, path = null) {
    if (path) return this._queuePath(id, path, max);
    if (!this._find(x0, z0, 0.6, 8)) return null;
    const out = [];
    let x = this._fx;
    let z = this._fz;
    let px = -dz;
    let pz = dx;
    // fold to the side with more room
    if (this._run(x, z, px, pz, 6) < this._run(x, z, -px, -pz, 6)) {
      px = -px;
      pz = -pz;
    }
    let folds = 0;
    let along = 0;
    // where people walk through the line it leaves them a gap (not where they walk along it)
    const paths = this._paths(x, z, 55);
    const across = (ax, az) => {
      for (let q = 0; q < paths.length; q += 4) {
        const ex = ax - paths[q];
        const ez = az - paths[q + 1];
        if (ex * ex + ez * ez < 0.8 && Math.abs(paths[q + 2] * dx + paths[q + 3] * dz) < 0.77) return true;
      }
      return false;
    };
    for (let k = 0; out.length / 3 < max && k < max * 2; k++) {
      const step = 0.62 + 0.2 * hashFloat('queue-s', id, k);
      const nx = x + dx * step;
      const nz = z + dz * step;
      if (!this._stand(nx, nz) || !this._stand(nx + dx * 0.6, nz + dz * 0.6) || along > 46) {
        // fold: one row over, back the other way
        if (folds >= 4) break;
        const fx = x + px * 1.5;
        const fz = z + pz * 1.5;
        if (!this._stand(fx, fz)) break;
        folds++;
        x = fx;
        z = fz;
        dx = -dx;
        dz = -dz;
        along = 0;
      } else {
        x = nx;
        z = nz;
        along += step;
      }
      if (across(x, z)) continue;
      const j = (hashFloat('queue-j', id, k) - 0.5) * 0.3;
      const turn = hashFloat('queue-t', id, k);
      // most look ahead, some turn to the one behind or look about
      const yaw = yawOf(-dx, -dz) + (turn < 0.15 ? (turn < 0.07 ? 2.4 : -2.2) : (turn - 0.5) * 0.7);
      out.push(x + px * j, z + pz * j, yaw);
      if (hashFloat('queue-2', id, k) < 0.28 && this._stand(x - px * 0.62, z - pz * 0.62)) out.push(x - px * 0.58 + dx * 0.1, z - pz * 0.58 + dz * 0.1, yawOf(-dx, -dz) + (turn - 0.5) * 0.9 + 0.3);
    }
    return out.length ? out : null;
  }

  /** The places of a queue along a given course (`path`: planar e, n from the head): one behind the other, now and then two abreast. */
  _queuePath(id, path, max) {
    const out = [];
    const paths = this._paths(path[0][0], -path[0][1], 55);
    let seg = 0;
    let t = 0;
    let bad = 0;
    for (let k = 0; out.length / 3 < max && k < max * 3 && seg < path.length - 1; k++) {
      let ax = path[seg][0];
      let az = -path[seg][1];
      let dx = path[seg + 1][0] - ax;
      let dz = -path[seg + 1][1] - az;
      let len = hyp(dx, dz);
      if (k > 0) t += 0.62 + 0.2 * hashFloat('queue-s', id, k);
      while (t > len && seg < path.length - 2) {
        t -= len;
        seg++;
        ax = path[seg][0];
        az = -path[seg][1];
        dx = path[seg + 1][0] - ax;
        dz = -path[seg + 1][1] - az;
        len = hyp(dx, dz);
      }
      if (t > len) break;
      dx /= len || 1;
      dz /= len || 1;
      const x = ax + dx * t;
      const z = az + dz * t;
      if (!this._stand(x, z)) {
        if (++bad > 8) break;
        continue;
      }
      bad = 0;
      // where people walk through the line it leaves them a gap
      let gap = false;
      for (let q = 0; q < paths.length && !gap; q += 4) {
        const ex = x - paths[q];
        const ez = z - paths[q + 1];
        gap = ex * ex + ez * ez < 0.8 && Math.abs(paths[q + 2] * dx + paths[q + 3] * dz) < 0.77;
      }
      if (gap) continue;
      const px = -dz;
      const pz = dx;
      const j = (hashFloat('queue-j', id, k) - 0.5) * 0.3;
      const turn = hashFloat('queue-t', id, k);
      const yaw = yawOf(-dx, -dz) + (turn < 0.15 ? (turn < 0.07 ? 2.4 : -2.2) : (turn - 0.5) * 0.7);
      out.push(x + px * j, z + pz * j, yaw);
      if (hashFloat('queue-2', id, k) < 0.28) {
        const sd = this._stand(x - px * 0.62, z - pz * 0.62) ? -1 : this._stand(x + px * 0.62, z + pz * 0.62) ? 1 : 0;
        if (sd) out.push(x + sd * px * 0.58 + dx * 0.1, z + sd * pz * 0.58 + dz * 0.1, yawOf(-dx, -dz) + (turn - 0.5) * 0.9 + 0.3);
      }
    }
    return out.length ? out : null;
  }

  /* ------------------------------------------------------------------------------------ gatherings */

  /**
   * Visitors before a sight (city module `sites.gatherings`, life.md 6.5): guided groups in a half circle round their guide, who stands
   * with the back to the sight, and pairs of whom one poses and one takes the picture. A group stays some four minutes and the next comes.
   */
  _gatherings() {
    const c = this.c;
    const h = c.hour;
    const wet = c.weather.rain > 0.5 ? 0.4 : 1;
    const f = c.demand.figures * 0.5 * (c.demand.weekend ? 1.3 : 1);
    const many = (a) => Math.round(lerp(a[0], a[1], f) * wet * Math.min(1, this._dens));
    for (const s of this.sites.gatherings) {
      const x0 = s.at[0];
      const z0 = -s.at[1];
      if (h < s.hours[0] || h >= s.hours[1] || !this._near(x0, z0, 30)) continue;
      const lx = s.look[0];
      const lz = -s.look[1];
      const groups = many(s.groups);
      for (let g = 0; g < groups; g++) {
        const sl = Math.floor((c._time + 240 * hashFloat('gather-o', s.id, g)) / 240);
        const lay = this._layout(`gather:${s.id}:${g}:${sl}`, x0, z0, () => this._groupLayout(s, g, sl, x0, z0, lx, lz), 30);
        if (!lay) continue;
        const life = 150 + 80 * hashFloat('gather-l', s.id, g, sl);
        this._spot(`gather:${s.id}:${g}:${sl}:g`, ROLE.NONE, lay[0], lay[1], lay[2], { kind: KIND.GUIDE, life: life + 10 });
        for (let m = 3; m < lay.length; m += 3) this._spot(`gather:${s.id}:${g}:${sl}:${m}`, ROLE.LISTENER, lay[m], lay[m + 1], lay[m + 2], { kind: KIND.TOURIST, life: life + 20 * hashFloat('gather-m', s.id, g, sl, m) });
      }
      const pairs = many(s.pairs);
      for (let q = 0; q < pairs; q++) {
        const sl = Math.floor((c._time + 50 * hashFloat('pair-o', s.id, q)) / 50);
        const lay = this._layout(`pair:${s.id}:${q}:${sl}`, x0, z0, () => this._pairLayout(s, q, sl, x0, z0, lx, lz), 30);
        if (!lay) continue;
        const life = 25 + 20 * hashFloat('pair-l', s.id, q, sl);
        // (the one who poses looks into the phone of the other; who takes the picture holds it up before the face)
        this._spot(`pair:${s.id}:${q}:${sl}:a`, ROLE.NONE, lay[0], lay[1], lay[2], { kind: KIND.TOURIST, life });
        this._spot(`pair:${s.id}:${q}:${sl}:b`, ROLE.NONE, lay[3], lay[4], lay[5], { kind: KIND.TOURIST, photo: true, life });
      }
    }
  }

  /** A guide and 7 to 13 listeners two rows deep: `[x, z, yaw]` of the guide, then of each listener; null where there is no room. */
  _groupLayout(s, g, sl, x0, z0, lx, lz) {
    const a0 = hashFloat('gather-a', s.id, g, sl) * 6.283;
    const r0 = s.r * Math.sqrt(hashFloat('gather-r', s.id, g, sl));
    if (!this._find(x0 + Math.cos(a0) * r0, z0 + Math.sin(a0) * r0, 1.2, 6)) return null;
    const gx = this._fx;
    const gz = this._fz;
    // (the group looks past the guide at the sight)
    let ux = lx - gx;
    let uz = lz - gz;
    const d = hyp(ux, uz) || 1;
    ux /= d;
    uz /= d;
    const out = [gx, gz, yawOf(-ux, -uz)];
    const n = 7 + Math.floor(7 * hashFloat('gather-n', s.id, g, sl));
    for (let m = 0; m < n && out.length < 3 * 15; m++) {
      const row = m % 2;
      const k = Math.floor(m / 2) - (Math.ceil(n / 2) - 1) / 2;
      const rr = 2.3 + row * 0.95 + 0.3 * hashFloat('gather-d', s.id, g, sl, m);
      const a = k * (0.78 / rr) * 1.25 + (row ? 0.16 : 0) + (hashFloat('gather-j', s.id, g, sl, m) - 0.5) * 0.1;
      // behind the guide's back is the sight: the listeners stand on the other side of him
      const x = gx - (ux * Math.cos(a) - uz * Math.sin(a)) * rr;
      const z = gz - (uz * Math.cos(a) + ux * Math.sin(a)) * rr;
      if (!this._stand(x, z)) continue;
      out.push(x, z, yawOf(gx - x, gz - z) + (hashFloat('gather-t', s.id, g, sl, m) - 0.5) * 0.5);
    }
    return out.length >= 3 * 5 ? out : null;
  }

  /** One who poses, the back to the sight, and one who takes the picture some three metres before them. */
  _pairLayout(s, q, sl, x0, z0, lx, lz) {
    const a0 = hashFloat('pair-a', s.id, q, sl) * 6.283;
    const r0 = s.r * Math.sqrt(hashFloat('pair-r', s.id, q, sl));
    if (!this._find(x0 + Math.cos(a0) * r0, z0 + Math.sin(a0) * r0, 0.7, 5)) return null;
    const ax = this._fx;
    const az = this._fz;
    let ux = lx - ax;
    let uz = lz - az;
    const d = hyp(ux, uz) || 1;
    ux /= d;
    uz /= d;
    const back = 2.4 + 1.6 * hashFloat('pair-d', s.id, q, sl);
    const bx = ax - ux * back;
    const bz = az - uz * back;
    if (!this._stand(bx, bz) || !this._stand(ax - ux * back * 0.5, az - uz * back * 0.5)) return null;
    return [ax, az, yawOf(-ux, -uz), bx, bz, yawOf(ux, uz)];
  }

  /**
   * The wall a place inside a building opens on: the nearest free ground and the way out, found once.
   * @returns {{x: number, z: number, nx: number, nz: number, room: number}|null} the foot of the wall, the
   *   outward normal, metres of free ground in front
   */
  _facade(key, x, z) {
    return this._layout(key, x, z, () => {
      const P = this.c.places;
      // the place is inside a house; one that reads as open ground is a kiosk on the pavement, or a landmark
      // whose walls the ground does not know yet
      if (this._free(x, z)) return this._ground ? undefined : null;
      let best = 15;
      let bx = 0;
      let bz = 0;
      for (let k = 0; k < 16; k++) {
        const dx = Math.cos(k * 0.3927);
        const dz = Math.sin(k * 0.3927);
        for (let d = 0; d < best; d += 0.5) {
          if (this._free(x + dx * d, z + dz * d)) {
            best = d;
            bx = dx;
            bz = dz;
            break;
          }
        }
      }
      if (best >= 15) return null;
      // the wall to a few centimetres
      let a0 = Math.max(0, best - 0.5);
      let a1 = best;
      for (let it = 0; it < 4; it++) {
        const m = (a0 + a1) / 2;
        if (this._free(x + bx * m, z + bz * m)) a1 = m;
        else a0 = m;
      }
      const wx = x + bx * a1;
      const wz = z + bz * a1;
      // the wall's own direction: where the free ground begins a metre to either side
      const edge = (s) => {
        const ox = -bz * s;
        const oz = bx * s;
        for (let d = -1.5; d <= 1.5; d += 0.1) if (this._free(wx + ox + bx * d, wz + oz + bz * d)) return d;
        return NaN;
      };
      const e0 = edge(-1.2);
      const e1 = edge(1.2);
      let nx = bx;
      let nz = bz;
      if (e0 === e0 && e1 === e1) {
        // tangent from the two edge points; the normal is its right-hand side that points to the free ground
        const tx = -bz * 2.4 + bx * (e1 - e0);
        const tz = bx * 2.4 + bz * (e1 - e0);
        const l = hyp(tx, tz) || 1;
        nx = tz / l;
        nz = -tx / l;
        if (nx * bx + nz * bz < 0) {
          nx = -nx;
          nz = -nz;
        }
      }
      return { x: wx, z: wz, nx, nz, room: this._run(wx, wz, nx, nz, 8) };
    });
  }

  /* -------------------------------------------------------------------------------------- weddings */

  _weddings() {
    const c = this.c;
    const W = c.weather;
    const h = c.hour;
    const season = weddingSeason(c.day, h, W);
    if (season < 0) return;
    const sl = Math.floor(this._min / 30);
    for (const s of this.sites.weddings) {
      const parties = Math.round(lerp(s.parties[0], s.parties[1], season) * (h < 13 || h >= 17 ? 0.6 : 1));
      // the spots taken in this half hour: the first `parties` of a shuffle
      for (let q = 0; q < s.spots.length; q++) {
        let rank = 0;
        const u = hashFloat('wed', s.id, q, c.day, sl);
        for (let r = 0; r < s.spots.length; r++) if (r !== q && hashFloat('wed', s.id, r, c.day, sl) < u) rank++;
        if (rank >= parties) continue;
        const sp = s.spots[q];
        const x = sp.at[0];
        const z = -sp.at[1];
        if (!this._near(x, z, 15)) continue;
        const lay = this._layout(`wed:${s.id}:${q}`, x, z, () => this._weddingLayout(s.id, q, x, z, sp.back[0], -sp.back[1]), 30);
        if (!lay) continue;
        const key = `wed:${s.id}:${q}:${c.day}:${sl}`;
        const fl = hashFloat('wed-fl', key);
        this._spot(`${key}:b`, ROLE.BRIDE, lay.bx, lay.bz, lay.yaw + 0.12, { hold: true, kind: KIND.RESIDENT, gear: [held(GEAR.SMALL, VARIANT.SMALL_BOUQUET, pick(FLOWERS, fl), pick(FLOWERS, 1 - fl), 0.0, 1.1, 0.22)] });
        this._spot(`${key}:g`, ROLE.GROOM, lay.gx, lay.gz, lay.yaw - 0.12, { hold: true, kind: KIND.RESIDENT });
        this._couple(key, lay, c.fixed.get(`${key}:b`), c.fixed.get(`${key}:g`));
        this._spot(`${key}:p`, ROLE.PHOTOGRAPHER, lay.px, lay.pz, lay.yaw + Math.PI, { hold: true, kind: KIND.RESIDENT });
        const n = Math.min(lay.guests.length / 3, Math.round((4 + 6 * hashFloat('wed-n', key)) * Math.min(1, this._dens)));
        for (let m = 0; m < n; m++) this._spot(`${key}:${m}`, ROLE.GUEST, lay.guests[m * 3], lay.guests[m * 3 + 1], lay.guests[m * 3 + 2], { hold: true, kind: KIND.RESIDENT });
      }
    }
  }

  /** A couple that lets doves go now and then (`_doves`). */
  _couple(key, lay, b, g) {
    if (!b || !g) return;
    let o = this._couples[this._coupleN];
    if (!o) o = this._couples[this._coupleN] = { key: '', x: 0, z: 0, yaw: 0, off: 0, b: null, g: null, flown: -1 };
    this._coupleN++;
    if (o.key !== key) {
      o.key = key;
      o.off = hashFloat('wed-dove', key) * DOVE_EVERY;
      o.flown = -1;
    }
    o.x = lay.bx;
    o.z = lay.bz;
    o.yaw = lay.yaw;
    o.b = b;
    o.g = g;
  }

  /** The hands of the couples with their doves, and the birds: every frame. @returns {number} birds drawn */
  _doves(G, max) {
    const c = this.c;
    const o = this._o;
    const D = this._dove;
    let drawn = 0;
    for (let k = 0; k < this._coupleN; k++) {
      const w = this._couples[k];
      const at = c._time + w.off;
      const turn = Math.floor(at / DOVE_EVERY);
      const t = at - turn * DOVE_EVERY;
      const step = c.weather.rain > 0.1 || c.weather.snow > 0.1 ? -1 : doveHands(t);
      if (t < DOVE_GO) w.flown = -1;
      for (let m = 0; m < 2; m++) {
        const f = m ? w.g : w.b;
        const i = f.agent;
        if (i < 0 || c.fixedId[i] !== f.id) continue;
        // (their own pose again: the bouquet in the bride's hands, the groom's arms down: roles.js)
        const own = m ? 0 : ACT.BOUQUET;
        f.bird = step >= 0;
        if (step < 0) {
          if (c.act[i] >= ACT.DOVE) {
            c.act[i] = own;
            c.arms[i] = m ? ARM.HANG + 16 * ARM.HOLD : ARM.HOLD + 16 * ARM.ACT;
          }
          continue;
        }
        c.act[i] = ACT.DOVE + step;
        c.arms[i] = ARM.ACT + 16 * ARM.ACT;
        const kH = c.rec[i * STRIDE + L.H] / 1.75;
        const s = t - DOVE_GO;
        const x = c.x[i];
        const z = c.z[i];
        const ex = x - c.camX;
        const ez = z - c.camZ;
        if (ex * ex + ez * ez > max * max) continue;
        doveAt(s < 0 ? step : 999, D);
        const yaw = c.yaw[i];
        const hx = x - Math.sin(yaw) * D.fwd * kH;
        const hz = z - Math.cos(yaw) * D.fwd * kH;
        const hy = c.y[i] + D.up * kH;
        o.scale = 1;
        o.tint = o.tint2 = 0xffffff;
        o.fade = 1;
        o.spin = o.pose = o.drop = 0;
        o.stretch = 1;
        o.phase = hashFloat('dove-w', w.key, m);
        if (s < 0) {
          // in the hands: a little to the side of the camera
          o.aux = VARIANT.SMALL_DOVE;
          o.roll = o.pitch = 0;
          o.fade = Math.min(1, t / DOVE_TAKE + 0.01);
          G.put(GEAR.SMALL, hx, hy, hz, yaw + (m ? -0.9 : 0.9), o);
          drawn++;
        } else if (s < DOVE_FLY) {
          doveFlight(s, m ? -1 : 1, -yaw + (m ? 0.3 : -0.3), D);
          o.aux = VARIANT.SMALL_DOVE_FLY;
          o.roll = D.roll;
          o.pitch = D.pitch;
          o.fade = D.scale;
          G.put(GEAR.SMALL, hx + D.x, hy + D.y, hz + D.z, D.yaw, o);
          drawn++;
          if (!m && w.flown !== turn) {
            w.flown = turn;
            if (s < 0.5) this._clap(hx, hy, hz);
          }
        }
      }
    }
    return drawn;
  }

  /** The clap of the wings of the doves let go, near by. */
  _clap(x, y, z) {
    const c = this.c;
    const A = c.ctx && c.ctx.audio;
    const dx = x - c.px;
    const dz = z - c.pz;
    if (dx * dx + dz * dz > 60 * 60 || !A || typeof A.has !== 'function' || typeof A.playAt !== 'function') return;
    try {
      if (A.has('pigeon.flap')) A.playAt('pigeon.flap', { x, y, z }, { gain: 0.35 });
    } catch (err) {
      /* the audio system went away */
    }
  }

  /** A couple with its back to the sight, the photographer 4-5 m before them, the guests beside the photographer. */
  _weddingLayout(id, q, x0, z0, backX, backZ) {
    if (!this._find(x0, z0, 1.2, 10)) return null;
    const x = this._fx;
    const z = this._fz;
    let bx = backX - x;
    let bz = backZ - z;
    const l = hyp(bx, bz) || 1;
    bx /= l;
    bz /= l;
    // the photographer: as far in front as the ground allows
    const room = this._run(x, z, -bx, -bz, 6);
    if (room < 2.5) return null;
    const d = Math.min(4.8, room - 0.3);
    const rx = -bz;
    const rz = bx;
    const yaw = yawOf(-bx, -bz); // the couple looks at the camera
    const guests = [];
    for (let m = 0; m < 12; m++) {
      const side = m & 1 ? 1 : -1;
      const o = side * (1.3 + 0.75 * (m >> 1) + 0.3 * hashFloat('wed-go', id, q, m));
      const back = d - 0.4 + (hashFloat('wed-gb', id, q, m) - 0.3) * 1.6;
      const gx = x - bx * back + rx * o;
      const gz = z - bz * back + rz * o;
      if (!this._free(gx, gz)) continue;
      guests.push(gx, gz, yawOf(x - gx, z - gz) + (hashFloat('wed-gy', id, q, m) - 0.5) * 0.5);
    }
    return { bx: x + rx * 0.31, bz: z + rz * 0.31, gx: x - rx * 0.31, gz: z - rz * 0.31, px: x - bx * d, pz: z - bz * d, yaw, guests };
  }

  /* ------------------------------------------------------------------------ steps, descents, parapet */

  _steps() {
    const c = this.c;
    const W = c.weather;
    const h = c.hour;
    const hh = h < 4 ? h + 24 : h;
    if (W.rain > 0.1 || W.snow > 0.1 || W.temp < 12 || hh < 10 || hh >= (whiteNights(c.day) ? 26 : 24)) return;
    const warm = W.temp >= 18 ? 1 : 0.55;
    const eve = hh >= 18 && hh < 23 ? 1 : hh >= 23 ? 0.6 : hh >= 13 ? 0.6 : 0.3;
    const k = warm * eve * this._dens;
    const sl = Math.floor(this._min / 10);
    const ground = c.ctx.world && c.ctx.world.ground;
    // the colonnade
    for (const s of this.sites.steps) {
      const x = s.at[0];
      const z = -s.at[1];
      if (!this._near(x, z, s.reach[1])) continue;
      const lay = this._stepsLayout(s, ground);
      if (!lay) continue;
      const n = lerp(s.n[0], s.n[1], eve * c.demand.figures) * warm * this._dens;
      const p = n / (lay.length / 4);
      for (let m = 0; m < lay.length; m += 4) {
        const life = 6 + 14 * hashFloat('steps-life', s.id, m);
        const q = Math.floor((this._min + hashFloat('steps-off', s.id, m) * life) / life);
        if (hashFloat('steps-on', s.id, m, q) >= p) continue;
        this._spot(`steps:${s.id}:${m}:${q}`, ROLE.STEP_SITTER, lay[m], lay[m + 1], lay[m + 2], { hold: true, y: lay[m + 3], seat: lowSeat(s.rise) });
      }
    }
    // the descents to the water and the parapet of the Neva (needs the built ground: `ctx.world.ground`)
    for (let l = 0; l < c.nLanes; l++) {
      const zn = c.laneZone[l];
      const bank = zn === ZONE.EMB || zn === ZONE.NEVA || zn === ZONE.GRIB;
      const id = c.laneId[l];
      const ledge = this._ledgeOf(id);
      if (!bank && !ledge) continue;
      const neva = zn === ZONE.NEVA || !!ledge;
      const back = neva ? 0.85 : 0.5;
      const spots = c._railSpots(id, back);
      if (!spots) continue;
      for (let m = 0; m < spots.length; m += 3) {
        const x = spots[m];
        const z = spots[m + 1];
        if (!(x === x) || !this._near(x, z)) continue;
        const yaw = spots[m + 2];
        const fx = Math.sin(yaw);
        const fz = -Math.cos(yaw);
        const d = ground && typeof ground.heightAt === 'function' ? this._descent(id, m, x + fx * back, z + fz * back, fx, fz, ground) : null;
        if (d) {
          for (let q = 0; q < d.length; q += 5) {
            const life = 8 + 20 * hashFloat('desc-life', id, m, q);
            const s2 = Math.floor((this._min + hashFloat('desc-off', id, m, q) * life) / life);
            if (hashFloat('desc-on', id, m, q, s2) >= 0.55 * k) continue;
            const seat = d[q + 4];
            this._spot(`desc:${id}:${m}:${q}:${s2}`, seat > 0 ? ROLE.STEP_SITTER : ROLE.WATCHER, d[q], d[q + 1], d[q + 2], { hold: seat > 0, y: d[q + 3], seat: seat > 0 ? lowSeat(seat) : undefined, life: life * 60 });
          }
        } else if (neva && d === null && ground) {
          // on the granite parapet, the back to the water, the feet hanging (1 per 5 m at the peak: half of the
          // people the crowd's own rule leans on it); a row of them on the semicircle of the Strelka
          const p = ledge ? ledge.p * k : 0.22 * k;
          for (let q = 0; q < (ledge ? 4 : 1); q++) {
            if (hashFloat('parapet', id, m, sl >> 1, q) >= p) continue;
            // (side by side in twos and threes, not evenly)
            const a = ledge ? (q - 1.5) * 0.95 + (hashFloat('parapet-a', id, m, q) - 0.5) * 0.25 : 0;
            const px = x + fx * (back - 0.24) - fz * a;
            const pz = z + fz * (back - 0.24) + fx * a;
            this._parAt.push(px, pz);
            this._spot(`par:${id}:${m}:${sl >> 1}${q ? `:${q}` : ''}`, ROLE.SITTER, px, pz, yaw + Math.PI + (hashFloat('parapet-y', id, m, q) - 0.5) * 0.5, { hold: true, seatY: c._heightAt(x, z) + 1.0, kind: hashFloat('parapet-k', id, m, q) < 0.5 ? KIND.STUDENT : KIND.TOURIST });
          }
        }
      }
    }
  }

  /**
   * The ledge (sites.js) a walk lane runs along: `{ p }`, the share of its sitting places taken at the peak (four
   * places every 5 m), or null.
   */
  _ledgeOf(id) {
    const list = this.sites.ledges;
    if (!list.length) return null;
    let v = this._ledge.get(id);
    if (v !== undefined) return v;
    const c = this.c;
    c.walk.sample(id << 1, c.g.edgeLen[(id / 3) | 0] / 2, 0, _smp, 0);
    v = null;
    for (const s of list) {
      if (hyp(_smp.x - s.at[0], _smp.z + s.at[1]) > s.r) continue;
      // the bank is about as long as the circle is wide and a half: `n` people at the peak on its places
      v = { p: lerp(s.n[0], s.n[1], c.demand.figures) / ((s.r * 2.6) / 5) / 4 };
    }
    this._ledge.set(id, v);
    return v;
  }

  /**
   * The stairs of a colonnade seen from a point in front of them: rays over the built ground (the landmark's
   * own steps are part of it) find where the stairs begin; people sit on a step with the feet on the one below.
   * @returns {number[]|null} `[x, z, yaw, y]` per seat (`y`: the step under the feet)
   */
  _stepsLayout(s, ground) {
    const key = `steps:${s.id}`;
    const have = this.cache.get(key);
    if (have) return have;
    if (!ground || typeof ground.heightAt !== 'function') return null;
    // (the model's ground may come a little after the tiles: look again every quarter of a minute)
    const now = this.c._time;
    if (this._none.get(key) > now - 15) return null;
    const x0 = s.at[0];
    const z0 = -s.at[1];
    if (!this._read(x0, z0, s.reach[1]) || (typeof ground.isLoaded === 'function' && !ground.isLoaded(x0, z0))) return null;
    this._none.set(key, now);
    const out = [];
    let lx = NaN;
    let lz = NaN;
    const top = s.rise * s.steps;
    for (let a = s.arc[0]; a <= s.arc[1]; a += 1) {
      const dx = Math.sin(a * DEG);
      const dz = -Math.cos(a * DEG);
      // walk out over the ground until it begins to climb like a staircase
      let base = ground.heightAt(x0 + dx * s.reach[0], z0 + dz * s.reach[0], 1);
      let foot = -1;
      for (let d = s.reach[0] + 1; d <= s.reach[1]; d += 1) {
        const h = ground.heightAt(x0 + dx * d, z0 + dz * d, base + 0.6);
        if (h > base + 0.04) {
          if (h > base + top + 0.1) break; // a wall or a kerb, not these stairs
          // the first metre of the climb: where it leaves the ground
          let lo = d - 1;
          let hi = d;
          for (let it = 0; it < 6; it++) {
            const m = (lo + hi) / 2;
            if (ground.heightAt(x0 + dx * m, z0 + dz * m, base + 0.6) > base + 0.01) hi = m;
            else lo = m;
          }
          // (stairs: about `top` higher after their whole run)
          const run = s.run * s.steps;
          const h1 = ground.heightAt(x0 + dx * (lo + run + 0.3), z0 + dz * (lo + run + 0.3), base + top + 0.6);
          if (Math.abs(h1 - base - top) < 0.12) foot = lo;
          break;
        }
        if (h < base - 0.3) break;
        base = h;
      }
      if (foot < 0) continue;
      // on step k (1: the lowest one), towards its back; the feet 0.45 m further down on step k - 1
      const u = hashFloat('steps-k', s.id, a);
      const k = 1 + Math.floor(u * u * (s.steps - 0.01));
      const d = foot + (k + 0.65) * s.run;
      const px = x0 + dx * d;
      const pz = z0 + dz * d;
      if (lx === lx && hyp(px - lx, pz - lz) < 0.8) continue;
      lx = px;
      lz = pz;
      out.push(px, pz, yawOf(-dx, -dz) + (hashFloat('steps-y', s.id, a) - 0.5) * 0.7, base + (k - 1) * s.rise);
    }
    if (!out.length) return null;
    this.cache.set(key, out);
    return out;
  }

  /** A place on a descent, once: a long landing is seen from several spots of the bank, or from two walk lanes. */
  _descentPlace(lay, x, z, yaw, y, seat) {
    const T = this._descTaken;
    const i = Math.floor(x / 0.6);
    const j = Math.floor(z / 0.6);
    for (let q = 0; q < 9; q++) {
      const p = T.get((i + (q % 3) - 1) * 1048576 + (j + ((q / 3) | 0) - 1));
      if (p && hyp(p[0] - x, p[1] - z) < 0.6) return;
    }
    T.set(i * 1048576 + j, [x, z]);
    lay.push(x, z, yaw, y, seat);
  }

  /**
   * A descent to the water in front of a point of the bank (`ex`, `ez` the water's edge, `(fx, fz)` out over
   * the water): places on its steps and its landing, from the built ground. Cached per rail spot.
   * @returns {number[]|null|undefined} `[x, z, yaw, y, seat]` per place (seat 0: standing); null: no descent
   *   here; undefined: the ground is not built yet
   */
  _descent(id, m, ex, ez, fx, fz, ground) {
    const key = `d:${id}:${m}`;
    let lay = this.cache.get(key);
    if (lay !== undefined) return lay;
    const c = this.c;
    // (the stairs are built a little after the tile: a bank without them is looked at again later)
    if (this._none.get(key) > c._time - 40) return null;
    if (typeof ground.isLoaded === 'function' && !ground.isLoaded(ex, ez)) return undefined;
    const top = c._heightAt(ex - fx * 0.9, ez - fz * 0.9);
    const water = ground.waterLevel;
    // the heights 1.2 m out from the wall, along it
    const tx = -fz;
    const tz = fx;
    const probe = (a, out) => ground.heightAt(ex + tx * a + fx * out, ez + tz * a + fz * out, top + 0.4);
    const h0 = probe(0, 1.2);
    if (!(h0 > water + 0.15 && h0 < top + 0.08)) {
      if (this._none.size > 4000) this._none.clear();
      this._none.set(key, c._time);
      return null;
    }
    // this spot looks down on a descent: only the spot nearest its landing lays it out (the others see it too)
    lay = [];
    let lowest = h0;
    let la = 0;
    for (let a = -9; a <= 9; a += 0.5) {
      const h = probe(a, 1.2);
      if (h > water + 0.15 && h < lowest - 0.01) {
        lowest = h;
        la = a;
      }
    }
    if (Math.abs(la) > 2.6) {
      // another rail spot is nearer to the landing
      this.cache.set(key, lay);
      return lay;
    }
    // the landing: the level run round the lowest point
    let a0 = la;
    let a1 = la;
    while (a0 > la - 8 && Math.abs(probe(a0 - 0.5, 1.2) - lowest) < 0.03) a0 -= 0.5;
    while (a1 < la + 8 && Math.abs(probe(a1 + 0.5, 1.2) - lowest) < 0.03) a1 += 0.5;
    const yawW = yawOf(fx, fz);
    // on the landing: standing at the water, sitting on its edge with the feet over the water
    for (let a = a0 + 0.5; a <= a1 - 0.3; a += 1.1) {
      const u = hashFloat('land', id, m, a);
      const out = u < 0.5 ? 1.55 : 0.9 + u;
      const hx = ex + tx * a + fx * out;
      const hz = ez + tz * a + fz * out;
      if (Math.abs(ground.heightAt(hx, hz, top + 0.4) - lowest) > 0.05) continue;
      if (u < 0.5) this._descentPlace(lay, hx, hz, yawW + (u - 0.25) * 1.2, lowest - 0.3, 0.3);
      else this._descentPlace(lay, hx, hz, yawW + (u - 0.75) * 1.6, lowest, 0);
    }
    // on the flights: sitting on a step, facing down the stairs
    for (const sg of [-1, 1]) {
      const from = sg < 0 ? a0 : a1;
      for (let d = 1.0; d < 6; d += 1.25) {
        const a = from + sg * d;
        const u = hashFloat('flight', id, m, a);
        const out = 0.5 + u * 1.0;
        const hx = ex + tx * a + fx * out;
        const hz = ez + tz * a + fz * out;
        const hy = ground.heightAt(hx, hz, top + 0.4);
        // the feet 0.45 m further down the stairs
        const gx = hx - tx * sg * 0.45;
        const gz = hz - tz * sg * 0.45;
        const gy = ground.heightAt(gx, gz, top + 0.4);
        if (!(hy > lowest + 0.1 && hy < top - 0.05 && gy < hy && gy > water)) continue;
        this._descentPlace(lay, hx, hz, yawOf(-tx * sg, -tz * sg) + (u - 0.5) * 0.5, gy, Math.min(0.4, Math.max(0.16, hy - gy + 0.1)));
      }
    }
    this.cache.set(key, lay);
    return lay;
  }

  /* -------------------------------------------------------------------------------------- fishermen */

  _fishers() {
    const c = this.c;
    const W = c.weather;
    const mo = c.demand.month;
    // no fishing from the parapets over the ice, in frost or rain
    if (mo <= 2 || mo === 11 || W.temp < 0 || W.rain > 0.3 || W.snow > 0.2) return;
    const h = c.hour;
    const dawn = h >= 4 && h < 9;
    const dusk = h >= 18 && h < 23;
    const smelt = mo === 3 || mo === 4; // April and May: the smelt run
    // per 5 m of parapet: 1 per 40 m at dawn and dusk in the run, 1 per 300 m otherwise
    const p = (smelt && (dawn || dusk) ? 5 / 40 : smelt ? 5 / 120 : dawn || dusk ? 5 / 300 : h >= 9 && h < 18 ? 5 / 600 : 5 / 1500) * Math.min(1.2, this._dens * 1.4);
    const ground = c.ctx.world && c.ctx.world.ground;
    const city = c.ctx.city;
    const water = ground && typeof ground.waterLevel === 'number' ? ground.waterLevel : city && typeof city.waterLevel === 'number' ? city.waterLevel : -2.6;
    const sl = Math.floor(this._min / 60);
    for (let l = 0; l < c.nLanes; l++) {
      if (c.laneZone[l] !== ZONE.NEVA) continue;
      const id = c.laneId[l];
      const spots = c._railSpots(id, 0.85);
      if (!spots) continue;
      for (let m = 0; m < spots.length; m += 3) {
        const x = spots[m];
        const z = spots[m + 1];
        if (!(x === x) || !this._near(x, z)) continue;
        if (hashFloat('fish', id, m, c.day, sl >> 1) >= p) continue;
        const yaw = spots[m + 2];
        const fx = Math.sin(yaw);
        const fz = -Math.cos(yaw);
        // at the parapet, the rod out over the water, the line down to it
        const px = x + fx * 0.3;
        const pz = z + fz * 0.3;
        const y = c._heightAt(px, pz);
        const key = `fish:${id}:${m}:${c.day}:${sl >> 1}`;
        const u = hashFloat('fish-u', key);
        const pitch = 0.45 + 0.3 * u;
        const tip = y + 1.03 + Math.sin(pitch) * 4.2;
        const gear = [held(GEAR.ROD, 0, 0x2a2d33, undefined, 0.12, 1.03, 0.3, { pitch, drop: Math.max(0.5, tip - water), fixedScale: true })];
        if (!this._spot(key, ROLE.FISHER, px, pz, yaw + (u - 0.5) * 0.3, { hold: true, gear })) continue;
        let it = this.cache.get(`fi:${id}:${m}`);
        if (!it) {
          const rx = -fz;
          const rz = fx;
          it = [item(GEAR.SMALL, px + rx * 0.55 + fx * 0.1, pz + rz * 0.55 + fz * 0.1, yaw, VARIANT.SMALL_BUCKET, pick(BUCKET, u)), item(GEAR.SMALL, px - rx * 0.6 - fx * 0.15, pz - rz * 0.6 - fz * 0.15, yaw + 0.6, VARIANT.SMALL_BOX, 0x4b5a3a)];
          this.cache.set(`fi:${id}:${m}`, it);
        }
        this._showAll(it);
      }
    }
  }

  /* --------------------------------------------------------------------------------------- terraces */

  _terraces() {
    const c = this.c;
    const day = c.day;
    // furniture stands from 1 May to 1 October (street.md 9.6)
    if (day < 121 || day > 274) return;
    const W = c.weather;
    const h = c.hour;
    const wet = W.rain > 0.1 || W.snow > 0.05;
    const open = h >= 9 && h < 23.5 && !wet;
    const people = h >= 13 && h < 23 && !wet && W.temp >= 12 ? lerp(0.6, 0.9, hashFloat('terrace-busy', day, Math.floor(h))) * (h >= 18 ? 1 : 0.75) * Math.min(1, this._dens) : 0;
    const cold = W.temp < 15;
    const env = c.ctx && c.ctx.env;
    const lit = open && !!env && env.night > 0.2;
    this._placesByRing(PLACE.CAFE, Math.min(c.radius, this.distance + 30), (x, z, a, b, t, k) => {
      // 30 % of the cafes on a pavement wide enough, nearly all on the pedestrian streets and those of the bars
      const u = hashFloat('terrace', t.key, k);
      if (u >= 0.85) return;
      const lively = this._lively(`tz:${t.key}:${k}`, x, z);
      if (u >= 0.3 && !lively) return;
      const lay = this._layout(`ter:${t.key}:${k}`, x, z, () => this._terraceLayout(t.key, k, x, z, lively), 20);
      if (!lay) return;
      for (let q = 0; q < lay.tables.length; q++) {
        const tb = lay.tables[q];
        this._show(tb.table);
        this._ghost(tb.table.x, tb.table.z);
        if (tb.parasol) {
          tb.parasol.aux = open ? VARIANT.PARASOL_OPEN : VARIANT.PARASOL_CLOSED;
          this._show(tb.parasol);
        }
        for (let m = 0; m < tb.chairs.length; m++) {
          const ch = tb.chairs[m];
          ch.aux = cold && open && (m + q) % 2 === 0 ? VARIANT.CHAIR_BLANKET : VARIANT.CHAIR_PLAIN;
          this._show(ch);
          const life = 15 + 30 * hashFloat('terrace-life', t.key, k, q, m);
          const s2 = Math.floor((this._min + hashFloat('terrace-off', t.key, k, q, m) * life) / life);
          if (hashFloat('terrace-on', t.key, k, q, m, s2) >= people) continue;
          this._spot(`ter:${t.key}:${k}:${q}:${m}:${s2}`, ROLE.SITTER, ch.x, ch.z, -ch.yaw, { life: life * 60, sitting: true });
        }
      }
      for (let q = 0; q < lay.edge.length; q++) {
        const e = lay.edge[q];
        if (e.heater) e.aux = cold && open ? VARIANT.TERRACE_HEATER_ON : VARIANT.TERRACE_HEATER;
        else if (e.string) e.aux = lit ? VARIANT.TERRACE_STRING_LIT : VARIANT.TERRACE_STRING;
        this._show(e);
        if (!e.string) this._ghost(e.x, e.z);
      }
      if (lit && lay.light) this._glow(`ter:${t.key}:${k}`, lay.light.x, lay.light.z, 2.3, 0xffb765, 26, 7);
    });
  }

  /** Is the street before a place one people come to sit in (closed to cars, or the bars of улица Рубинштейна)? */
  _lively(key, x, z) {
    const known = this.cache.get(key);
    if (known !== undefined) return known;
    const c = this.c;
    if (!c._laneOf || c.walk.nearest(x, z, 16, _whit) < 0) return false;
    const lane = c._laneOf[_whit.wd >> 1];
    if (lane < 0) return false; // (not among the lanes round the player yet)
    const zone = c.laneZone[lane];
    const on = zone === ZONE.NIGHT || zone === ZONE.PEDESTRIAN || zone === ZONE.P2;
    this.cache.set(key, on);
    return on;
  }

  /** 3-8 tables along the wall beside the door, 1.2 m out, two chairs each along the wall, a parasol over some. */
  _terraceLayout(tile, k, x, z, lively) {
    const f = this._facade(`tf:${tile}:${k}`, x, z);
    // (the bars of a narrow street put one row of small tables right against the wall)
    const slim = lively && !!f && f.room < 3.5;
    if (!f || f.room < (lively ? 2.5 : 3.5)) return null;
    const tx = -f.nz;
    const tz = f.nx;
    const want = 3 + Math.floor(hashFloat('terrace-n', tile, k) * 5.99);
    const u = hashFloat('terrace-u', tile, k);
    const v = hashFloat('terrace-v', tile, k);
    const round = u < 0.35;
    const four = f.room >= 5.2 && v < 0.5;
    const out = four ? 1.75 : slim ? 0.62 : 1.2;
    const reach = slim ? 0.55 : 0.95;
    const pass = slim ? f.room - out - 0.2 : 1.9;
    const tables = [];
    const tint = pick(TABLE, u);
    const chair = pick(CHAIR, v);
    const blanket = pick(BLANKET, u);
    const sun = pick(PARASOL, hashFloat('terrace-p', tile, k));
    const parasols = !slim && hashFloat('terrace-ps', tile, k) < 0.6;
    const yawWall = yawOf(f.nx, f.nz);
    for (let q = 0; tables.length < want && q < want + 4; q++) {
      // both ways from the door, which stays clear
      const side = q & 1 ? 1 : -1;
      const along = side * (1.5 + 2.05 * (q >> 1));
      const px = f.x + f.nx * out + tx * along;
      const pz = f.z + f.nz * out + tz * along;
      // the table, and room to walk past beyond it
      if (!this._clear(px, pz, reach) || !this._free(px + f.nx * pass, pz + f.nz * pass) || (!slim && !this._free(px + f.nx * 2.6, pz + f.nz * 2.6))) continue;
      // it must stand before this wall, not round a corner
      if (this._free(px - f.nx * (out + 0.4), pz - f.nz * (out + 0.4))) continue;
      const table = item(GEAR.TABLE, px, pz, yawWall + (hashFloat('terrace-ty', tile, k, q) - 0.5) * 0.2, round ? VARIANT.TABLE_ROUND : VARIANT.TABLE_SQUARE, tint);
      const chairs = [];
      const seat = (ox, oz) => {
        const cx = px + ox;
        const cz = pz + oz;
        // a chair faces the table
        const it = item(GEAR.CHAIR, cx, cz, yawOf(-ox, -oz), VARIANT.CHAIR_PLAIN, chair, blanket);
        chairs.push(it);
      };
      seat(tx * 0.64, tz * 0.64);
      seat(-tx * 0.64, -tz * 0.64);
      if (four) {
        seat(f.nx * 0.64, f.nz * 0.64);
        seat(-f.nx * 0.64, -f.nz * 0.64);
      }
      const parasol = parasols && (q >> 1) % 2 === 0 ? item(GEAR.PARASOL, px + tx * side * 1.0, pz + tz * side * 1.0, yawWall, VARIANT.PARASOL_OPEN, sun) : null;
      tables.push({ table, chairs, parasol, along });
    }
    if (tables.length < 2) return null;
    return { tables, ...this._terraceEdge(tile, k, f, tables, out + (four ? 1.2 : 0.8), parasols) };
  }

  /**
   * What edges a terrace (street.md 10.13): a trough of boxwood and petunias before each table and at the two
   * ends, a menu stand by the way in, a gas heater at some, strings of bulbs where there are no parasols.
   */
  _terraceEdge(tile, k, f, tables, out, parasols) {
    const tx = -f.nz;
    const tz = f.nx;
    const edge = [];
    const yaw = yawOf(f.nx, f.nz);
    const wood = pick(TROUGH, hashFloat('terrace-w', tile, k));
    const bloom = pick(BLOOM, hashFloat('terrace-b', tile, k));
    const at = (along, o) => [f.x + f.nx * o + tx * along, f.z + f.nz * o + tz * along];
    // two metres of the pavement stay clear beyond it
    const room = (along) => {
      for (let d = 0.2; d <= 2.0; d += 0.45) if (!this._free(...at(along, out + d))) return false;
      return true;
    };
    let a0 = 1e9;
    let a1 = -1e9;
    for (const tb of tables) {
      a0 = Math.min(a0, tb.along);
      a1 = Math.max(a1, tb.along);
    }
    const boxes = hashFloat('terrace-e', tile, k) < 0.7;
    // nothing stands where people walk
    const paths = this._paths(f.x + f.nx * out, f.z + f.nz * out, 0.6 * (a1 - a0) + 4);
    const way = (x, z, r) => {
      for (let q = 0; q < paths.length; q += 4) if (hyp(x - paths[q], z - paths[q + 1]) < r) return true;
      return false;
    };
    for (const tb of tables) {
      const [x, z] = at(tb.along, out);
      if (!room(tb.along) || way(x, z, 0.6)) continue;
      if (boxes) edge.push(item(GEAR.TERRACE, x, z, yaw, VARIANT.TERRACE_BOX, wood, bloom));
      if (!parasols) {
        const e = item(GEAR.TERRACE, x, z, yaw, VARIANT.TERRACE_STRING);
        e.string = true;
        edge.push(e);
      }
    }
    if (boxes) {
      // the short sides, across the way along the wall
      for (const [along, s] of [
        [a0 - 1.25, -1],
        [a1 + 1.25, 1],
      ]) {
        const [x, z] = at(along, out * 0.55);
        if (this._clear(x, z, 0.5) && !way(x, z, 0.6)) edge.push(item(GEAR.TERRACE, x, z, yawOf(tx * s, tz * s), VARIANT.TERRACE_BOX, wood, bloom));
      }
    }
    const [mx, mz] = at(0.55, out * 0.9);
    if (this._clear(mx, mz, 0.3) && !way(mx, mz, 0.5)) edge.push(item(GEAR.TERRACE, mx, mz, yaw, VARIANT.TERRACE_MENU));
    if (hashFloat('terrace-h', tile, k) < 0.3) {
      const [x, z] = at(tables[0].along + TERRACE_SPAN / 2, out * 0.5);
      if (this._clear(x, z, 0.3) && !way(x, z, 0.55)) {
        const e = item(GEAR.TERRACE, x, z, yaw, VARIANT.TERRACE_HEATER);
        e.heater = true;
        edge.push(e);
      }
    }
    const [lx, lz] = at((a0 + a1) / 2, out * 0.7);
    return { edge, light: parasols ? null : { x: lx, z: lz } };
  }

  /**
   * A light a scene asks for while it lasts (the lamp light, when that system runs): asked for again at every
   * round, gone when it is not.
   */
  _glow(key, x, z, h, color, intensity, radius) {
    const g = this._glows.get(key);
    if (g) {
      g.on = true;
      return;
    }
    if (this._glows.size >= 24) return;
    const LL = this.c.ctx.world && this.c.ctx.world.lampLight;
    if (!LL || typeof LL.addSource !== 'function') return;
    this._glows.set(key, { on: true, h: LL.addSource({ x, y: this.c._heightAt(x, z) + h, z, color, intensity, radius }) });
  }

  /** Put out the lights nobody asked for in this round. */
  _glowsOut(all) {
    for (const [key, g] of this._glows) {
      if (g.on && !all) g.on = false;
      else {
        if (g.h && g.h.remove) g.h.remove();
        this._glows.delete(key);
      }
    }
  }

  /* ---------------------------------------------------------------------------------------- smokers */

  _smokers() {
    const c = this.c;
    const h = c.hour;
    const hh = h < 6 ? h + 24 : h;
    if (hh < 21.5 || hh >= 28.5) return;
    const W = c.weather;
    const wd = c.demand.weekday;
    // the nights of Friday and Saturday (after midnight: the day before)
    const night = hh >= 24 ? (wd + 6) % 7 : wd;
    const busy = (night === 4 || night === 5 ? 1 : 0.55) * (hh < 22.5 ? 0.5 : hh >= 27 ? 0.5 : 1) * (W.rain > 0.3 ? 0.4 : 1) * (W.temp < -8 ? 0.5 : 1);
    const sl = Math.floor(this._min / 6);
    this._placesByRing(PLACE.BAR, c.radius, (x, z, a, b, t, k) => {
      const lay = this._layout(`bar:${t.key}:${k}`, x, z, () => this._smokeLayout(t.key, k, x, z), 20);
      if (!lay) return;
      // 3-8 outside each bar at the peak
      const n = Math.min(lay.length / 3, Math.round((3 + 5 * hashFloat('smoke-n', t.key, k, sl >> 2)) * busy * Math.min(1.1, this._dens)));
      for (let m = 0; m < n; m++) {
        const life = 4 + 5 * hashFloat('smoke-life', t.key, k, m);
        const s2 = Math.floor((this._min + hashFloat('smoke-off', t.key, k, m) * life) / life);
        this._spot(`bar:${t.key}:${k}:${m}:${s2}`, ROLE.SMOKER, lay[m * 3], lay[m * 3 + 1], lay[m * 3 + 2], { life: life * 60 });
      }
    });
  }

  /** Two loose circles by the door: places 0.9-2.6 m out from the wall, facing the middle of their circle. */
  _smokeLayout(tile, k, x, z) {
    const f = this._facade(`bf:${tile}:${k}`, x, z);
    if (!f || f.room < 1.6) return null;
    const tx = -f.nz;
    const tz = f.nx;
    const out = [];
    const depth = Math.min(2.4, f.room - 0.5);
    for (let g = 0; g < 2; g++) {
      const along = (g ? 2.6 : -1.9) + (hashFloat('smoke-g', tile, k, g) - 0.5) * 1.2;
      const cx = f.x + f.nx * (0.5 + depth * 0.5) + tx * along;
      const cz = f.z + f.nz * (0.5 + depth * 0.5) + tz * along;
      for (let m = 0; m < 4; m++) {
        const a = (m / 4) * 6.283 + hashFloat('smoke-a', tile, k, g) * 6.283;
        const r = Math.min(0.75, depth * 0.45) + 0.15 * hashFloat('smoke-r', tile, k, g, m);
        const px = cx + Math.cos(a) * r;
        const pz = cz + Math.sin(a) * r;
        if (!this._free(px, pz)) continue;
        out.push(px, pz, yawOf(cx - px, cz - pz) + (hashFloat('smoke-y', tile, k, g, m) - 0.5) * 0.6);
      }
    }
    // the two circles in turn, so that a few people make two pairs rather than one full ring
    const mixed = [];
    const half = Math.ceil(out.length / 6);
    for (let q = 0; q < half; q++) for (const o of [q * 3, (q + half) * 3]) if (o < out.length) mixed.push(out[o], out[o + 1], out[o + 2]);
    return mixed.length ? mixed : null;
  }

  /* -------------------------------------------------------------------------------- parked scooters */

  /**
   * Rental kick scooters left standing (street.md 10.12): clusters of 3-10 at the corners of the main streets
   * and by the metro doors from May to October, a stray one here and there on the ordinary streets. Things
   * only, no figures.
   */
  _scooters() {
    const c = this.c;
    const day = c.day;
    if (!inSeason(day)) {
      this.scootersLeft.length = 0;
      this.scootersTaken.clear();
      return;
    }
    this._showAll(this.scootersLeft);
    if (!c.walk || !c.nLanes) return;
    const R2 = (Math.min(c.radius, this.distance + 30)) ** 2;
    let n = 0;
    for (let q = 0; q < c.nLanes && n < 40; q++) {
      const zn = c.laneZone[q];
      const main = zn === ZONE.N1 || zn === ZONE.N2 || zn === ZONE.N3 || zn === ZONE.A || zn === ZONE.B;
      if (!main && zn !== ZONE.C && zn !== ZONE.EMB && zn !== ZONE.NIGHT) continue;
      const id = c.laneId[q];
      // a zone at one corner in three of the main streets, a stray scooter on one pavement in fourteen elsewhere
      const u = hashFloat('scoot', id);
      if (u >= (main ? 0.34 : 0.07)) continue;
      const wd = id << 1;
      const len = c.walk.length(wd);
      if (len < (main ? 30 : 20)) continue;
      const end = hashFloat('scoot-end', id) < 0.5;
      const s = main ? (end ? len - 7 : 7) : len * (0.25 + 0.5 * hashFloat('scoot-s', id));
      c.walk.sample(wd, s, 0, _smp, 0);
      const dx = _smp.x - c.cx;
      const dz = _smp.z - c.cz;
      if (dx * dx + dz * dz > R2) continue;
      const lay = this._layout(`sc:${id}`, _smp.x, _smp.z, () => this._scooterLayout(id, _smp.x, _smp.z, _smp.hx, _smp.hz, main), 20);
      if (!lay) continue;
      this._showAll(lay);
      n++;
    }
  }

  /** The parked scooter nearest to a point within `r` metres, or null (src/sim/scooter.js boards it). */
  scooterNear(x, z, r) {
    let best = null;
    let d1 = r * r;
    for (let k = 0; k < this.listN; k++) {
      const it = this.list[k];
      if (it.kind !== GEAR.SCOOTER) continue;
      const d2 = (it.x - x) ** 2 + (it.z - z) ** 2;
      if (d2 <= d1) {
        d1 = d2;
        best = it;
      }
    }
    return best;
  }

  /** Take a parked scooter out of the street at once. */
  takeScooter(it) {
    const left = this.scootersLeft.indexOf(it);
    if (left >= 0) this.scootersLeft.splice(left, 1);
    else this.scootersTaken.add(spotKey(it));
    for (let k = 0; k < this.listN; k++) {
      if (this.list[k] !== it) continue;
      this.list[k] = this.list[--this.listN];
      break;
    }
  }

  /** Leave a scooter standing at a place. @param {number} yaw compass radians @returns {Object} the thing */
  leaveScooter(x, y, z, yaw, tint) {
    const it = item(GEAR.SCOOTER, x, z, yaw, 0, tint);
    it.y = y;
    it.roll = 0.14;
    it.left = true;
    this.scootersLeft.push(it);
    this.list[this.listN++] = it;
    while (this.scootersLeft.length > SCOOTERS_LEFT) this.takeScooter(this.scootersLeft[0]);
    return it;
  }

  /** A row along the kerb edge of the pavement (or one scooter by the wall): standing on their stands, a few lying. */
  _scooterLayout(id, x, z, hx, hz, main) {
    const P = this.c.places;
    // the kerb: the side on which the roadway is nearer
    let side = 0;
    let dist = 0;
    for (let d = 0.6; d <= 6 && !side; d += 0.2) {
      const r = P.blockedAt(x - hz * d, z + hx * d);
      const l = P.blockedAt(x + hz * d, z - hx * d);
      if (r === BLOCK.UNKNOWN || l === BLOCK.UNKNOWN) return undefined;
      if (r === BLOCK.ROADWAY) side = 1;
      else if (l === BLOCK.ROADWAY) side = -1;
      dist = d;
    }
    if (!side) return null;
    // unit vector to the kerb, and the row's middle 0.9 m inside it (a scooter is 1.15 m long)
    const kx = -hz * side;
    const kz = hx * side;
    const mx = x + kx * (dist - 0.9);
    const mz = z + kz * (dist - 0.9);
    const out = [];
    const count = main ? 3 + Math.floor(hashFloat('scoot-n', id) * 7.99) : 1;
    const fleet0 = Math.floor(hashFloat('scoot-f', id) * 3);
    // scooters stand across the pavement edge, front wheels to the kerb, 0.42 m apart
    const face = yawOf(kx, kz);
    for (let m = 0; m < count; m++) {
      const t = (m - (count - 1) / 2) * 0.42 + (hashFloat('scoot-j', id, m) - 0.5) * 0.12;
      let px = mx + hx * t;
      let pz = mz + hz * t;
      const lying = hashFloat('scoot-l', id, m) < (main ? 0.12 : 0.35);
      if (lying) {
        // fallen over, or dropped a step away from the row
        px -= kx * (0.5 + 0.6 * hashFloat('scoot-o', id, m));
        pz -= kz * (0.5 + 0.6 * hashFloat('scoot-o', id, m));
      }
      // where the kerb bends towards the row the scooter steps back; none hangs a wheel over the roadway
      for (let q = 0; q < 6 && P.blockedAt(px + kx * 0.75, pz + kz * 0.75) === BLOCK.ROADWAY; q++) {
        px -= kx * 0.2;
        pz -= kz * 0.2;
      }
      if (!this._free(px, pz) || P.blockedAt(px + kx * 0.7, pz + kz * 0.7) === BLOCK.ROADWAY) continue;
      const fleet = (fleet0 + (hashFloat('scoot-m', id, m) < 0.25 ? 1 + Math.floor(hashFloat('scoot-k', id, m) * 2) : 0)) % 3;
      const it = item(GEAR.SCOOTER, px, pz, face + (hashFloat('scoot-y', id, m) - 0.5) * (lying ? 2.4 : 0.3), 0, SCOOTER_TINTS[fleet]);
      it.roll = lying ? 1.44 : 0.14;
      out.push(it);
    }
    return out.length ? out : null;
  }

  /* -------------------------------------------------------------------------------- bridge watchers */

  /** How full the embankments are for a bridge whose first raising starts at clock hour `t0` (0..1). */
  static watchShare(hour, t0, day) {
    // the night belongs to the evening before
    const eve = hour < 12 ? day - 1 : day;
    // (the season is counted by the calendar day of the opening, after midnight)
    const open = cityDraw().season;
    if (eve + 1 < open[0] || eve + 1 > open[1]) return 0;
    const season = whiteNights(eve) ? 1 : (eve >= 121 && eve < 145) || (eve >= 213 && eve <= 273) ? 0.3 : (eve >= 274 && eve <= 304) || (eve > 198 && eve < 213) ? (eve > 198 && eve < 213 ? 0.6 : 0.05) : 0.04;
    const h = hour < 12 ? hour : hour - 24;
    const d = h - t0;
    // Palace Bridge (01:10): the first come after midnight, dense from half an hour before (life.md 6.5: 00:30 to
    // 02:00), full from 5 min before until 25 min after the leaves begin to rise, gone by an hour and a bit
    const t = d < -1 ? 0 : d < -0.6 ? ((d + 1) / 0.4) * 0.6 : d < -0.1 ? 0.6 + ((d + 0.6) / 0.5) * 0.4 : d < 0.4 ? 1 : d < 0.85 ? 1 - ((d - 0.4) / 0.45) * 0.45 : d < 1.2 ? 0.55 * (1 - (d - 0.85) / 0.35) : 0;
    return season * t;
  }

  _watchers() {
    const c = this.c;
    const W = c.weather;
    const names = this.sites.watch;
    const wet = W.rain > 0.3 ? 0.4 : 1;
    for (const sp of cityDraw().spans) {
      const weight = names[sp.name];
      const times = cityDraw().times[sp.name];
      if (!weight || !times) continue;
      // nobody comes on the nights without raising (the May holidays)
      if (!drawClosed(sp.name, times[0][0], c.hour < 12 ? c.day : (c.day % 365) + 1)) continue;
      const mx = (sp.x0 + sp.x1) / 2;
      const mz = (sp.z0 + sp.z1) / 2;
      if (!this._near(mx, mz, 330)) continue;
      const share = Scenes.watchShare(c.hour, times[0][0], c.day) * weight * wet;
      if (share < 0.004) continue;
      // per 5 m of parapet: 150-300 people per 100 m in the White Nights (life.md 6.5), three rows deep
      const per = 11 * share * Math.min(1.2, this._dens * 1.3);
      // the nearest places first: the figures the crowd may spare stand where the player is
      for (let ring = 0; ring < WATCH_RINGS.length - 1; ring++) for (let l = 0; l < c.nLanes; l++) {
        const id = c.laneId[l];
        // (the semicircle of the Strelka is a garden path over the same granite)
        if (c.laneZone[l] !== ZONE.NEVA && !this._ledgeOf(id)) continue;
        const spots = c._railSpots(id, 0.55);
        if (!spots) continue;
        for (let m = 0; m + 3 < spots.length; m += 3) {
          const x = spots[m];
          const z = spots[m + 1];
          const x1 = spots[m + 3];
          const z1 = spots[m + 4];
          if (!(x === x) || !(x1 === x1)) continue;
          const seg = hyp(x1 - x, z1 - z);
          if (seg > 7.5) continue;
          const d = hyp(x - mx, z - mz);
          if (d > 300 || !this._near(x, z)) continue;
          const own = hyp(x - c.cx, z - c.cz);
          if (own < WATCH_RINGS[ring] || own >= WATCH_RINGS[ring + 1]) continue;
          // thinner away from the bridge
          const n = Math.round(per * (1 - 0.6 * (d / 300)) + hashFloat('watch-n', id, m) - 0.5);
          const yaw = spots[m + 2];
          const fx = Math.sin(yaw);
          const fz = -Math.cos(yaw);
          for (let q = 0; q < n && q < 12; q++) {
            // the first row at the parapet, the next ones behind it looking over the shoulders
            const row = q % 3;
            const col = Math.floor(q / 3);
            const t = (col + 0.5 + (row & 1 ? 0.4 : 0) + (hashFloat('watch-t', id, m, q) - 0.5) * 0.3) / 4;
            if (t >= 1) continue;
            const px = x + (x1 - x) * t - fx * row * 0.62;
            const pz = z + (z1 - z) * t - fz * row * 0.62;
            if (row ? !this._free(px, pz) : this._sitsAt(px, pz)) continue;
            // looking at the bridge, not straight over the water
            let look = yawOf(mx - px, mz - pz);
            let dy = look - yaw;
            dy = dy - Math.round(dy / 6.2832) * 6.2832;
            look = yaw + Math.max(-1.1, Math.min(1.1, dy)) + (hashFloat('watch-y', id, m, q) - 0.5) * 0.3;
            if (!this._spot(`watch:${id}:${m}:${q}:${c.day}`, ROLE.WATCHER, px, pz, look, { life: 1e9, variant: 1 })) {
              if (this._budget <= 0) return;
            }
          }
        }
      }
    }
  }

  /** Somebody sits on the parapet here (within a man's width). */
  _sitsAt(x, z) {
    const P = this._parAt;
    for (let k = 0; k < P.length; k += 2) if (hyp(P[k] - x, P[k + 1] - z) < 0.65) return true;
    return false;
  }

  /* ------------------------------------------------------------------------------------------ draw */

  /**
   * Put the things into the gear renderer (every frame).
   * @param {import('./gearRender.js').GearRenderer} G
   */
  draw(G) {
    const c = this.c;
    const max = this.distance;
    const max2 = max * max;
    const cx = c.camX;
    const cz = c.camZ;
    const o = this._o;
    let drawn = 0;
    for (let k = 0; k < this.listN; k++) {
      const it = this.list[k];
      const dx = it.x - cx;
      const dz = it.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 > max2) continue;
      if (c._hasCam && d2 > 64 && !c._frustum.intersectsSphere(sphereAt(c._sphere, it.x, it.y + 1.2, it.z, 2.6))) continue;
      const d = Math.sqrt(d2);
      it.fade = d > max - 12 ? (max - d) / 12 : 1;
      G.put(it.kind, it.x, it.y, it.z, it.yaw, it);
      drawn++;
    }
    // what the figures hold
    const rec = c.rec;
    for (let k = 0; k < this.held.length; k++) {
      const f = this.held[k];
      const i = f.agent;
      if (i < 0 || c.fixedId[i] !== f.id) continue;
      const x = c.x[i];
      const z = c.z[i];
      const dx = x - cx;
      const dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 > max2) continue;
      const r = i * STRIDE;
      const kH = rec[r + L.H] / 1.75;
      const yaw = c.yaw[i];
      const cs = Math.cos(yaw);
      const sn = Math.sin(yaw);
      const y = c.y[i] - hipDrop(c.act[i], kH);
      const d = Math.sqrt(d2);
      const fade = d > max - 12 ? (max - d) / 12 : 1;
      for (let g = 0; g < f.gear.length; g++) {
        const h = f.gear[g];
        if (f.bird && h.aux === VARIANT.SMALL_BOUQUET) continue; // (a guest keeps the flowers while she has the dove)
        const bx = h.right * kH;
        const bz = -h.fwd * kH;
        o.scale = h.fixedScale ? 1 : kH;
        o.tint = h.tint;
        o.tint2 = h.tint2;
        o.spin = h.spin;
        // the bow and the bellows move with the hands: the same clock as the figure's
        o.phase = h.sync ? rec[r + L.SEED] : 0;
        o.fade = fade;
        o.roll = h.roll;
        o.pitch = h.pitch;
        o.aux = h.aux;
        o.stretch = h.stretch;
        o.pose = h.pose;
        o.drop = h.drop;
        // (`turn`: the thing's own facing against the figure's, radians)
        G.put(h.kind, x + cs * bx + sn * bz, y + h.up * kH, z - sn * bx + cs * bz, h.turn ? yaw + h.turn : yaw, o);
        drawn++;
      }
    }
    this.drawn = drawn + this._doves(G, max);
  }

  stats() {
    return { ...this.counts, figures: this.n, things: this.listN, drawn: this.drawn, layouts: this.cache.size };
  }

  dispose() {
    this.feast.dispose();
    const s = this._sound;
    if (s && s.handle && typeof s.handle.stop === 'function') {
      try {
        s.handle.stop(0.2);
      } catch (err) {
        /* gone */
      }
    }
    this._sound = null;
    this._glowsOut(true);
    this.cache.clear();
    this._descTaken.clear();
    this._none.clear();
    this.listN = 0;
    this.held.length = 0;
  }
}

function sphereAt(s, x, y, z, r) {
  s.center.set(x, y, z);
  s.radius = r;
  return s;
}
