/**
 * The people of the New Year (docs/style/life.md 10.6): one more scene of the street (scenes.js).
 *
 * - at the fair (`ctx.world.festive`, places `seller`, `buyer`, `table`): somebody behind every counter while it is open,
 *   a queue at the food, people looking at the goods, friends at the tables with a steaming paper cup;
 * - round the tree of Palace Square: circles of friends, people who look up at it, somebody photographed by a friend
 *   with the tree behind, phones held up, after dark a child with a sparkler and a parent beside it;
 * - Father Frost and Snegurochka (a costume like any other: no real person, no firm), who pose with a child;
 * - skaters on the rink, riders on the horses of the carousel, people going down the ice slide and climbing back;
 * - the crowd on the Neva that has come to see fireworks (`ctx.world.fireworks`), any night of the year there are any.
 *
 * All are fixed places of the crowd (`Scenes._spot`). Those who skate, ride and slide are moved by `move(dt)` after the
 * crowd's own step: their way is a function of the crowd's clock, so nothing is stored. The numbers are estimates
 * (life.md 10.6 gives the hours; nobody counted heads), tuned to "busy, one can still walk".
 */
import { hashFloat } from '../../core/rng.js';
import { ROLE } from './roles.js';
import { GEAR, VARIANT } from './gear.js';
import { LAYOUT, STRIDE, KIND } from './look.js';
import { lowSeat, hipDrop } from './rig.js';
import { ZONE } from './demand.js';
import { crewsOf } from './aboard.js';
import { SLIDE, slideHeight } from '../../world/festive/models.js';

const L = LAYOUT;
const TAU = Math.PI * 2;
const yawOf = (fx, fz) => Math.atan2(fx, -fz);
const hyp = (a, b) => Math.sqrt(a * a + b * b);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** People have come to see fireworks from this many minutes before to this many after the start of the last shell. */
const WATCH_BEFORE = 25;
const WATCH_AFTER = 8;
const WATCH_RINGS = [0, 40, 80, 140, 1e9];
/** Colour of a sparkler's light, linear. */
const SPARK_LIGHT = [1, 0.74, 0.42];

/** Metres a skater covers with one push, so the legs move slowly. */
const GLIDE = 3.4;

/**
 * How many come out for the New Year, 0..1.3 (docs/style/life.md 10.6; the shares are estimates).
 * @param {number} day day of the year 1..365 @param {number} hour 0..24
 */
export function feastShare(day, hour) {
  const h = ((hour % 24) + 24) % 24;
  // the night of 31 December: people come out before midnight, most stay an hour
  if (day >= 365 && h >= 22) return h < 23.25 ? 0.7 : 1.3;
  if (day <= 1 && h < 5) return h < 1 ? 1.3 : h < 3 ? 0.65 : 0.25;
  let d = 0;
  if (day >= 335) d = day < 354 ? 0.4 : day < 363 ? 0.8 : 1;
  else if (day <= 15) d = day <= 8 ? 1 : 0.5;
  if (!d) return 0;
  const k = h < 7 ? 0.03 : h < 10 ? 0.1 : h < 12 ? 0.3 : h < 16 ? 0.55 : h < 21 ? 1 : h < 23 ? 0.55 : 0.2;
  return d * k;
}

/** Hours when Father Frost is out: afternoons and evenings of the last days of the year, and its night. */
export function frostOut(day, hour) {
  if (day >= 365) return hour >= 12;
  if (day <= 1 && hour < 1.5) return true;
  return (day >= 354 || day <= 8) && hour >= 12 && hour < 21;
}

/** A thing in the hand (scenes.js `held`): metres in the figure's frame, right, up, forward. */
const inHand = (aux, tint, right, up, fwd, more) => ({
  kind: GEAR.FEAST, aux, tint, tint2: 0xffffff, right, up, fwd, scale: 1, roll: 0, pitch: 0, stretch: 1, pose: 0, drop: 0, spin: 0, ...more,
});
const SPARKLER = [inHand(VARIANT.FEAST_SPARKLER, 0xffffff, 0.2, 1.31, 0.35, { pitch: 0.35, fixedScale: true })];
const FROST = [inHand(VARIANT.FEAST_FROST_HEAD, 0xb3161f, 0, 1.61, 0.01), inHand(VARIANT.FEAST_FROST_TRIM, 0xffffff, 0, 0, 0)];
const SNOW = [inHand(VARIANT.FEAST_SNOW_HEAD, 0x5b93c9, 0, 1.61, 0.01), inHand(VARIANT.FEAST_SNOW_TRIM, 0xffffff, 0, 0, 0)];

/** Who moves: which way (`fn`), the spot's key and the numbers of the way. */
const RINK = 1;
const RIDE = 2;
const DOWN = 3;

export class Feast {
  /** @param {import('./scenes.js').Scenes} scenes */
  constructor(scenes) {
    this.s = scenes;
    /** Those `move` drives: `{ how, key, k, ... }`; rebuilt with every `want`. */
    this.movers = [];
    /** Keys of the spots of people with a hot cup. */
    this.cups = [];
    /** Father Frost now: a place for his calls (audio/voices.js), or null. */
    this.frost = null;
    /** Child with a sparkler nearest to the player, for its fizz, or null. */
    this.spark = null;
    this._crew = { count: 0, draw() {}, breath: (b) => this._steam(b) };
    this._list = null;
  }

  /** Ask for everybody (a scene of `Scenes.want`, called on it: `this.s` spends its budget). */
  want() {
    const s = this.s;
    const c = s.c;
    if (!this._list && c.ctx && c.ctx.world) {
      this._list = crewsOf(c.ctx);
      this._list.push(this._crew);
    }
    this.movers.length = 0;
    this.cups.length = 0;
    this.frost = null;
    this.spark = null;
    const world = c.ctx.world || {};
    this._salute(world.fireworks);
    const F = world.festive;
    if (!F || !F.active) return;
    const share = feastShare(c.day, c.hour) * clamp(s._dens, 0, 1.3) * (c.weather.rain > 0.4 ? 0.35 : 1) * (c.weather.temp < -18 ? 0.5 : 1);
    if (share <= 0) return;
    const at = F.places();
    this._nearFirst(at);
    this._frosts(at, share);
    for (const p of at) {
      if (!s._near(p.x, p.z, 45)) continue;
      if (p.kind === 'tree' && p.height > 20) this._tree(p, share, F.treeLit);
      else if (F.fairOpen) {
        if (p.kind === 'seller') this._seller(p);
        else if (p.kind === 'buyer') this._buyer(p, share);
        else if (p.kind === 'table') this._table(p, share);
        else if (p.kind === 'rink') this._rink(p, share);
        else if (p.kind === 'carousel') this._carousel(p, share, F);
        else if (p.kind === 'slideFoot' && p.lane === 0) this._slide(p, at, share);
      }
      if (p.kind === 'photo') this._photo(p, share);
      if (s._budget <= 0) return;
    }
  }

  /** The places nearest to the player come first: what the budget cannot pay is far away. */
  _nearFirst(list) {
    const { cx, cz } = this.s.c;
    list.sort((a, b) => (a.x - cx) ** 2 + (a.z - cz) ** 2 - ((b.x - cx) ** 2 + (b.z - cz) ** 2));
  }

  /** The number of an hour or so of a group, so that not everybody changes at once. */
  _slot(id, minutes = 50) {
    return Math.floor(this.s._min / minutes + hashFloat('feast-slot', id));
  }

  /* ------------------------------------------------------------------------------------------ the fair */

  _seller(p) {
    // (who calls has the voice of the recording: audio/feast.js CALLS)
    const o = { hold: true, y: p.y };
    if (p.name === 'ЁЛОЧНЫЕ ИГРУШКИ') o.female = false;
    else if (/ГЛИНТ|БЛИН|ПРЯНИК|ВАРЕЖ/.test(p.name || '')) o.female = true;
    if (/ВАРЕЖ|ПРЯНИК/.test(p.name || '')) o.kind = KIND.ELDERLY;
    else if (o.female !== undefined) o.kind = KIND.RESIDENT;
    this.s._spot(`feast:s${p.site}:${p.x.toFixed(0)}:${p.z.toFixed(0)}`, ROLE.VENDOR, p.x, p.z, yawOf(Math.sin(p.yaw), Math.cos(p.yaw)), o);
  }

  /** A queue at the food, one or two people at the other counters. */
  _buyer(p, share) {
    const s = this.s;
    const id = `${p.site}:${p.x.toFixed(0)}:${p.z.toFixed(0)}`;
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    if (p.goods !== 'food') {
      const slot = this._slot(id, 12);
      for (let m = 0; m < 2; m++) {
        if (hashFloat('feast-b', id, m, slot) >= 0.7 * share) continue;
        const o = m ? 0.55 : -0.4;
        const x = p.x - fz * o;
        const z = p.z + fx * o;
        if (s._free(x, z)) s._spot(`feast:b${id}:${m}:${slot}`, m ? ROLE.LISTENER : ROLE.REVELLER, x, z, yawOf(fx, fz) + (m ? -0.25 : 0.2), { life: 1e9 });
      }
      return;
    }
    const lay = s._layout(`feast:q${id}`, p.x, p.z, () => this._line(id, p.x, p.z, -fx, -fz), 20);
    if (!lay) return;
    // (hot wine and chocolate draw more than gingerbread)
    const popular = /ГЛИНТ|ШОКОЛАД|БЛИН|ПЫШК|КОЛБАС/.test(p.name || '') ? 1 : 0.6;
    const n = Math.min(lay.n, Math.round(6.5 * share * popular * (0.5 + hashFloat('feast-n', id, this._slot(id, 25)))));
    const day = s.c.day;
    for (let m = 0; m < n; m++) s._spot(`feast:q${id}:${m}:${day}`, ROLE.QUEUER, lay.at[m * 3], lay.at[m * 3 + 1], lay.at[m * 3 + 2], { life: 1e9 });
    if (n > 1) s._lines.push({ id: `feast${id}`, key: `feast:q${id}:`, day, n, dx: lay.dx, dz: lay.dz, door: null });
  }

  /** A short line away from a counter, bent to the side where there is most room. */
  _line(id, x0, z0, dx, dz) {
    const s = this.s;
    let best = null;
    for (const turn of hashFloat('feast-t', id) < 0.5 ? [0.35, -0.35, 1.0, -1.0] : [-0.35, 0.35, -1.0, 1.0]) {
      const cs = Math.cos(turn);
      const sn = Math.sin(turn);
      const ux = dx * cs - dz * sn;
      const uz = dx * sn + dz * cs;
      const at = [];
      let x = x0;
      let z = z0;
      for (let m = 0; m < 7; m++) {
        if (!s._stand(x, z)) break;
        const j = (hashFloat('feast-j', id, m) - 0.5) * 0.3;
        // (somebody turned to the one behind)
        const look = hashFloat('feast-l', id, m) < 0.2 ? 2.5 : (hashFloat('feast-k', id, m) - 0.5) * 0.6;
        at.push(x - uz * j, z + ux * j, yawOf(-ux, -uz) + look);
        const step = 0.66 + 0.2 * hashFloat('feast-d', id, m);
        x += ux * step;
        z += uz * step;
      }
      if (!best || at.length > best.at.length) best = { at, n: at.length / 3, dx: ux, dz: uz };
      if (best.n >= 6) break;
    }
    return best && best.n ? best : null;
  }

  _table(p, share) {
    const s = this.s;
    const id = `${p.x.toFixed(1)}:${p.z.toFixed(1)}`;
    const slot = this._slot(id, 20);
    if (hashFloat('feast-tb', id, slot) >= 0.75 * share) return;
    const cup = hashFloat('feast-cup', id, slot) < 0.75;
    const key = `feast:t${id}:${slot}`;
    if (s._spot(key, ROLE.REVELLER, p.x, p.z, yawOf(Math.sin(p.yaw), Math.cos(p.yaw)), { life: 1e9, variant: cup ? 1 : 0 }) && cup) this.cups.push(key);
  }

  /** Before a tunnel, a figure of light, a sky of stars: one photographs the other. */
  _photo(p, share) {
    const s = this.s;
    if (this.frost && hyp(p.x - this.frost.x, p.z - this.frost.z) < 6) return;
    const id = `${p.x.toFixed(0)}:${p.z.toFixed(0)}`;
    const slot = this._slot(id, 9);
    if (hashFloat('feast-p', id, slot) >= 0.8 * share) return;
    // (a step clear of the fence or the figure they stand before)
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    this._pair(`feast:p${id}:${slot}`, p.x + fx * 1.1, p.z + fz * 1.1, fx, fz, 2.4);
  }

  /** Somebody photographed at a point, facing `(fx, fz)`, and the friend with the phone `d` metres before them. */
  _pair(key, x, z, fx, fz, d) {
    const s = this.s;
    if (!s._free(x, z) || !s._free(x + fx * d, z + fz * d)) return false;
    const two = hashFloat(key, 'two') < 0.45;
    const side = two ? 0.32 : 0;
    s._spot(`${key}:0`, ROLE.REVELLER, x - fz * side, z + fx * side, yawOf(fx, fz), { life: 1e9, variant: 2 });
    if (two) s._spot(`${key}:1`, ROLE.REVELLER, x + fz * side, z - fx * side, yawOf(fx, fz) + 0.1, { life: 1e9, variant: 2 });
    return s._spot(`${key}:2`, ROLE.REVELLER, x + fx * d, z + fz * d, yawOf(-fx, -fz), { life: 1e9, variant: 3 });
  }

  /* ------------------------------------------------------------------------------------- the great tree */

  _tree(p, share, lit) {
    const s = this.s;
    const c = s.c;
    const day = c.day;
    // groups on a spiral from the fence outwards, thinner further away
    const lay = s._layout(`feast:tree:${p.site}`, p.x, p.z, () => {
      const out = [];
      for (let k = 0; k < 110; k++) {
        const r = 10.2 + 34 * ((k + 0.5) / 110) ** 0.8;
        const a = k * 2.399963 + 0.4 * hashFloat('feast-a', k);
        const x = p.x + Math.cos(a) * r;
        const z = p.z + Math.sin(a) * r;
        if (s._clear(x, z, 1.1)) out.push(x, z, k);
      }
      return out;
    }, 45);
    if (!lay) return;
    const dark = c.ctx.env ? (c.ctx.env.night > 0.45 ? 1 : 0) : c.hour >= 16.5 || c.hour < 9 ? 1 : 0;
    const n = lay.length / 3;
    // (the hour round midnight of 31 December is the fullest of the season)
    const full = (day >= 365 && c.hour >= 23.25) || (day <= 1 && c.hour < 1) ? 1.5 : 1;
    const want = 46 * share * full * (lit && dark ? 1 : 0.55);
    for (let q = 0; q < n; q++) {
      const k = lay[q * 3 + 2];
      const x = lay[q * 3];
      const z = lay[q * 3 + 1];
      // (the first of the spiral stand at the fence: they are taken more often)
      if (hashFloat('feast-on', k, this._slot(k)) * n * (0.6 + (0.8 * q) / n) >= want) continue;
      if (this.frost && hyp(x - this.frost.x, z - this.frost.z) < 5.5) continue;
      const slot = this._slot(k);
      const key = `feast:g${k}:${day}:${slot}`;
      const u = hashFloat('feast-u', k, slot);
      const dx = p.x - x;
      const dz = p.z - z;
      const l = hyp(dx, dz) || 1;
      const ux = dx / l;
      const uz = dz / l;
      if (u < 0.27) this._circle(key, x, z, k, slot);
      else if (u < 0.55) {
        // side by side, looking up at it, some with the phone held up
        const m = 1 + Math.floor(hashFloat('feast-m', k, slot) * 3);
        for (let j = 0; j < m; j++) {
          const o = (j - (m - 1) / 2) * 0.62;
          s._spot(`${key}:${j}`, hashFloat('feast-ph', k, slot, j) < 0.6 ? ROLE.WATCHER : ROLE.REVELLER, x - uz * o, z + ux * o, yawOf(ux, uz) + (hashFloat('feast-y', k, j) - 0.5) * 0.3, { life: 1e9, variant: 1 });
        }
      } else if (u < 0.82) this._pair(key, x + ux * 1.2, z + uz * 1.2, -ux, -uz, 2.6);
      else if (dark) this._sparkler(key, x, z, k);
      else this._circle(key, x, z, k, slot);
      if (s._budget <= 0) return;
    }
  }

  /** Three to five who know each other; a cup in some hands. */
  _circle(key, x, z, k, slot) {
    const s = this.s;
    const m = 3 + Math.floor(hashFloat('feast-c', k, slot) * 3);
    const r = 0.42 + 0.09 * m;
    for (let j = 0; j < m; j++) {
      const a = (j / m) * TAU + hashFloat('feast-ca', k, slot, j) * 0.5;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const cup = hashFloat('feast-cc', k, slot, j) < 0.35;
      if (s._spot(`${key}:${j}`, ROLE.REVELLER, x + cx * r, z + cz * r, yawOf(-cx, -cz) + (hashFloat('feast-cy', k, j) - 0.5) * 0.4, { life: 1e9, variant: cup ? 1 : 0 }) && cup) this.cups.push(`${key}:${j}`);
    }
  }

  /** A child with a sparkler, sometimes two, and the parent beside. */
  _sparkler(key, x, z, k) {
    const s = this.s;
    const a = hashFloat('feast-sa', k) * TAU;
    const fx = Math.cos(a);
    const fz = Math.sin(a);
    const kids = hashFloat('feast-s2', k) < 0.4 ? 2 : 1;
    for (let j = 0; j < kids; j++) {
      const o = j ? 0.75 : -0.05;
      const px = x - fz * o;
      const pz = z + fx * o;
      if (!s._spot(`${key}:k${j}`, ROLE.SPARKLER, px, pz, yawOf(fx, fz) + (j ? -0.4 : 0.2), { life: 1e9, kind: KIND.CHILD, gear: SPARKLER })) return;
      if (!j) {
        s._glow(`feast:spark${k}`, px + fx * 0.4, pz + fz * 0.4, 1.05, SPARK_LIGHT, 1.1, 5);
        const c = s.c;
        const d = hyp(px - c.cx, pz - c.cz);
        if (!this.spark || d < this.spark.d) this.spark = { x: px, y: c._heightAt(px, pz) + 1, z: pz, d };
      }
    }
    s._spot(`${key}:p`, ROLE.REVELLER, x + fx * 1.15 + fz * 0.4, z + fz * 1.15 - fx * 0.4, yawOf(-fx, -fz), { life: 1e9, variant: hashFloat('feast-sp', k) < 0.5 ? 3 : 0 });
  }

  /* --------------------------------------------------------------------------- Father Frost and the maiden */

  _frosts(at, share) {
    const s = this.s;
    const c = s.c;
    if (!frostOut(c.day, c.hour) || c.weather.rain > 0.5) return;
    let n = 0;
    for (const p of at) {
      // before the great tree, and at the tree of the fair
      if (p.kind !== 'tree' || p.height < 9 || !s._near(p.x, p.z, 30)) continue;
      if (n >= 2) return;
      const lay = s._layout(`feast:frost:${p.site}`, p.x, p.z, () => this._frostPlace(p), 25);
      if (!lay) continue;
      n++;
      const { x, z, fx, fz } = lay;
      const yaw = yawOf(fx, fz);
      const id = `feast:frost:${p.site}`;
      // (`(-fz, fx)` is their right)
      s._spot(`${id}:0`, ROLE.FROST, x - fz * 0.52, z + fx * 0.52, yaw - 0.1, { hold: true, gear: FROST, female: false, kind: KIND.RESIDENT });
      s._spot(`${id}:1`, ROLE.FROST, x + fz * 0.5, z - fx * 0.5, yaw + 0.12, { hold: true, gear: SNOW, female: true, kind: KIND.STUDENT, variant: 1 });
      const d = hyp(x - c.cx, z - c.cz);
      if (!this.frost || d < this.frost.d) this.frost = { x: x - fz * 0.52, y: c._heightAt(x, z) + 1.6, z: z + fx * 0.52, d };
      // the family of the minute: the child between them, the one with the phone, somebody who waits
      const slot = this._slot(id, 7);
      if (hashFloat(id, 'kid', slot) < 0.35 + 0.65 * share) {
        s._spot(`${id}:k:${slot}`, ROLE.REVELLER, x + fx * 0.45, z + fz * 0.45, yaw, { life: 1e9, kind: KIND.CHILD, variant: 2 });
        s._spot(`${id}:f:${slot}`, ROLE.REVELLER, x + fx * 3.1, z + fz * 3.1, yawOf(-fx, -fz), { life: 1e9, variant: 3 });
      }
      for (let m = 0; m < 3; m++) {
        if (hashFloat(id, 'wait', m, slot) >= share * 0.8) continue;
        const o = m === 2 ? 1.6 : -1.35 - m * 0.7;
        s._spot(`${id}:w${m}:${slot}`, ROLE.REVELLER, x + fx * (2.9 + m * 0.3) - fz * o, z + fz * (2.9 + m * 0.3) + fx * o, yawOf(-fx, -fz) + (m === 2 ? 0.4 : -0.35), { life: 1e9, kind: m === 1 ? KIND.CHILD : undefined });
      }
    }
  }

  /** Clear ground for the two before a tree, their backs to it: on the side with most room. */
  _frostPlace(p) {
    const s = this.s;
    let best = null;
    for (let k = 0; k < 24; k++) {
      // (from the side the square is entered: the south-west of the great tree, towards the arch)
      const a = 2.2 + (k & 1 ? -1 : 1) * Math.ceil(k / 2) * (TAU / 24);
      const fx = Math.cos(a);
      const fz = Math.sin(a);
      const r = p.r + (p.height > 20 ? 5.6 : 1.7);
      const x = p.x + fx * r;
      const z = p.z + fz * r;
      if (!s._clear(x, z, 1)) continue;
      const room = s._run(x, z, fx, fz, 6);
      if (!best || room > best.room) best = { x, z, fx, fz, room };
      if (room >= 6) break;
    }
    return best && best.room >= 2.5 ? best : null;
  }

  /* -------------------------------------------------------------------------- the rink, the carousel, the slide */

  _rink(p, share) {
    const s = this.s;
    const n = Math.round(13 * Math.min(1.15, share));
    const slot = this._slot('rink', 40);
    for (let m = 0; m < n; m++) {
      const id = `feast:r${m}:${slot + (m % 3)}`;
      const kid = hashFloat(id, 'kid') < 0.3;
      const mv = {
        how: RINK, key: id, x: p.x, z: p.z, y: p.y, cs: Math.cos(p.yaw), sn: Math.sin(p.yaw),
        // the careful ones keep to the board, the quick ones inside; all go round the same way
        a: p.hx - 0.9 - 2.6 * hashFloat(id, 'a'), b: p.hz - 0.8 - 1.9 * hashFloat(id, 'a'),
        v: (kid ? 1.0 : 1.5) + 1.3 * hashFloat(id, 'v') * hashFloat(id, 'a'), t0: (m + hashFloat(id, 't') * 0.6) / n,
      };
      place(mv, s.c._time, _w);
      if (!s._spot(id, ROLE.SKATER, _w.x, _w.z, _w.yaw, { hold: true, life: 1e9, y: p.y, kind: kid ? KIND.CHILD : undefined })) return;
      this.movers.push(mv);
    }
  }

  _carousel(p, share, F) {
    const s = this.s;
    // (the carousel stands a little smaller than its model)
    const R = F.carousel.r;
    const sc = p.r / R;
    const base = p.y - 0.45;
    const slot = Math.floor(s._min / 6);
    let n = 0;
    for (let k = 0; k < 12; k++) {
      for (let ring = 0; ring < 3; ring++) {
        if (ring === 1 && k & 1) continue;
        if (hashFloat('feast-h', k, ring, slot) >= 0.75 * share || n >= 16) continue;
        n++;
        const r = ring === 0 ? R - 0.85 : ring === 1 ? R - 1.9 : R - 1.45;
        const id = `feast:h${k}:${ring}:${slot}`;
        const mv = { how: RIDE, key: id, x: p.x, z: p.z, y: base + ((ring === 2 ? 3.0 : 0.42) + 0.98) * sc, r: r * sc, up: 0.17 * sc, a: (k / 12) * TAU + (ring === 0 ? 0 : ring === 1 ? 0.26 : 0.13), ph: ((k * 0.37 + r) % 1) * TAU, F };
        place(mv, 0, _w);
        if (!s._spot(id, ROLE.RIDER, _w.x, _w.z, _w.yaw, { hold: true, life: 1e9, y: _w.y, kind: hashFloat(id, 'kid') < 0.7 ? KIND.CHILD : undefined })) return;
        this.movers.push(mv);
      }
    }
    // the parents watch from the fence, three wait for the next turn
    for (let q = 0; q < 9; q++) {
      if (hashFloat('feast-hw', q, this._slot(q, 12)) >= share * 0.8) continue;
      const a = q * 0.698 + 0.2;
      const x = p.x + Math.cos(a) * 6.6;
      const z = p.z + Math.sin(a) * 6.6;
      if (s._free(x, z)) s._spot(`feast:hw${q}:${this._slot(q, 12)}`, q % 3 ? ROLE.REVELLER : ROLE.WATCHER, x, z, yawOf(-Math.cos(a), -Math.sin(a)), { life: 1e9, variant: q % 3 === 1 ? 3 : 0 });
    }
  }

  /** People who go down on the ice, walk back beside it, climb the stair and go down again. */
  _slide(foot, at, share) {
    const s = this.s;
    let n = 0;
    let x = 0;
    let z = 0;
    for (const p of at) if (p.kind === 'slideFoot' && p.site === foot.site) (x += p.x), (z += p.z), n++;
    if (!n) return;
    // up the slide, against the way one goes down it; the places are half a metre in from the foot of the model
    const ux = -Math.sin(foot.yaw);
    const uz = -Math.cos(foot.yaw);
    const mid = { x: x / n - ux * 0.5, z: z / n - uz * 0.5 };
    const lay = s._layout('feast:slide', mid.x, mid.z, () => {
      // the side with a free way back: chalets stand along the other
      let best = null;
      for (const side of [1, -1]) {
        const o = side * (SLIDE.w / 2 + 1.3);
        let free = 0;
        for (let k = 0; k <= 36; k++) if (s._free(mid.x + ux * k * 2 - uz * o, mid.z + uz * k * 2 + ux * o)) free++;
        if (!best || free > best.free) best = { side, free };
      }
      return best.free >= 30 ? best : null;
    }, 45);
    if (!lay) return;
    const count = Math.round(15 * Math.min(1.1, share));
    const slot = this._slot('slide', 45);
    for (let m = 0; m < count; m++) {
      const id = `feast:d${m}:${slot + (m % 2)}`;
      const mv = { how: DOWN, key: id, x: mid.x, z: mid.z, y: foot.y - 0.35, ux, uz, side: lay.side, lane: (m * 3) % 4, t0: (m + 0.5 * hashFloat(id, 't')) / count, v: 1.2 + 0.25 * hashFloat(id, 'v') };
      place(mv, s.c._time, _w);
      if (!s._spot(id, ROLE.RIDER, _w.x, _w.z, _w.yaw, { hold: true, life: 1e9, y: _w.y, variant: 1, kind: hashFloat(id, 'kid') < 0.4 ? KIND.CHILD : KIND.STUDENT })) return;
      this.movers.push(mv);
    }
  }

  /* -------------------------------------------------------------------------------------- the fireworks */

  /** Rows of people along the parapets of the Neva within sight of the shells. */
  _salute(W) {
    const s = this.s;
    const c = s.c;
    const share = saluteShare(W);
    if (share <= 0.02) return;
    const P = W.place;
    const wet = c.weather.rain > 0.3 ? 0.4 : 1;
    // per 5 m of parapet, three rows deep on the nearest quays [E]
    const per = 11 * share * wet * Math.min(1.2, s._dens * 1.2);
    const slot = c.day * 2 + (c.hour >= 12 ? 1 : 0);
    let budget = Math.min(s._budget, Math.floor(c.maxAgents * 0.3));
    for (let ring = 0; ring + 1 < WATCH_RINGS.length; ring++) {
      for (let l = 0; l < c.nLanes; l++) {
        const id = c.laneId[l];
        if (c.laneZone[l] !== ZONE.NEVA && !s._ledgeOf(id)) continue;
        const spots = c._railSpots(id, 0.55);
        if (!spots) continue;
        for (let m = 0; m + 5 < spots.length; m += 3) {
          const x = spots[m];
          const z = spots[m + 1];
          const x1 = spots[m + 3];
          const z1 = spots[m + 4];
          if (!(x === x) || !(x1 === x1) || hyp(x1 - x, z1 - z) > 7.5 || !s._near(x, z)) continue;
          const own = hyp(x - c.cx, z - c.cz);
          if (own < WATCH_RINGS[ring] || own >= WATCH_RINGS[ring + 1]) continue;
          const d = hyp(x - P.x, z - P.z);
          if (d > 1300) continue;
          const yaw = spots[m + 2];
          const fx = Math.sin(yaw);
          const fz = -Math.cos(yaw);
          const n = Math.min(12, Math.round(per * clamp(1.25 - d / 1500, 0.25, 1) + hashFloat('salute-n', id, m) - 0.5));
          for (let q = 0; q < n; q++) {
            const row = q % 3;
            const t = (Math.floor(q / 3) + 0.5 + (row & 1 ? 0.4 : 0) + (hashFloat('salute-t', id, m, q) - 0.5) * 0.3) / 4;
            if (t >= 1) continue;
            const px = x + (x1 - x) * t - fx * row * 0.62;
            const pz = z + (z1 - z) * t - fz * row * 0.62;
            if (!s._free(px, pz) || (!row && s._sitsAt(px, pz))) continue;
            // over the water at the fortress, a little apart
            let dy = yawOf(P.x - px, P.z - pz) - yaw;
            dy -= Math.round(dy / TAU) * TAU;
            const look = yaw + clamp(dy, -1.2, 1.2) + (hashFloat('salute-y', id, m, q) - 0.5) * 0.35;
            if (!s._spot(`salute:${id}:${m}:${q}:${slot}`, ROLE.WATCHER, px, pz, look, { life: 1e9, variant: 1 }) && s._budget <= 0) return;
            if (--budget <= 0) return;
          }
        }
      }
    }
  }

  /* ------------------------------------------------------------------------------------------ each frame */

  /** Move the skaters, the riders and the sliders (crowd.js, after its own step). No allocations. */
  move(dt) {
    const c = this.s.c;
    const t = c._time;
    const seen = c.drawDist > 0 ? c.drawDist * c.drawDist : 4e4;
    for (let k = 0; k < this.movers.length; k++) {
      const m = this.movers[k];
      const f = c.fixed.get(m.key);
      if (!f || f.agent < 0) continue;
      const i = f.agent;
      if (c.fixedId[i] !== f.id) continue;
      const dx = c.x[i] - c.camX;
      const dz = c.z[i] - c.camZ;
      if (dx * dx + dz * dz > seen) continue;
      place(m, t, _w);
      const kH = c.rec[i * STRIDE + L.H] / 1.75;
      c.x[i] = _w.x;
      c.z[i] = _w.z;
      c.yaw[i] = c.tyaw[i] = -_w.yaw;
      c.hx[i] = Math.sin(_w.yaw);
      c.hz[i] = -Math.cos(_w.yaw);
      c.v[i] = _w.v;
      if (_w.v > 0) c.phase[i] = (c.phase[i] + (dt * _w.v) / _w.step) % 1;
      if (_w.sit > 0) {
        c.mode[i] = MODE_SIT;
        c.sit[i] = _w.sit;
        // the hips on the seat: the drawn figure sinks by `hipDrop`
        c.y[i] = _w.y + hipDrop(_w.sit, kH) - 0.83 * kH;
      } else {
        c.mode[i] = MODE_IDLE;
        c.sit[i] = 0;
        c.y[i] = _w.y;
      }
    }
  }

  /** Steam over the cups (breath.js crew: only where the air is cold). */
  _steam(b) {
    const c = this.s.c;
    for (let k = 0; k < this.cups.length; k++) {
      const f = c.fixed.get(this.cups[k]);
      if (!f || f.agent < 0) continue;
      const i = f.agent;
      const dx = c.x[i] - b.eye.x;
      const dz = c.z[i] - b.eye.z;
      if (dx * dx + dz * dz > 400) continue;
      const kH = c.rec[i * STRIDE + L.H] / 1.75;
      const cs = Math.cos(c.yaw[i]);
      const sn = Math.sin(c.yaw[i]);
      const bx = -0.19 * kH;
      const bz = -0.36 * kH;
      // (a breath that rises on the spot: no way forward)
      b.add(c.x[i] + cs * bx + sn * bz, c.y[i] + 1.36 * kH, c.z[i] - sn * bx + cs * bz, 0, 0, 0, (c.rec[i * STRIDE + L.SEED] * 7.31) % 1, 0.8);
    }
  }

  dispose() {
    const l = this._list;
    if (l) {
      const k = l.indexOf(this._crew);
      if (k >= 0) l.splice(k, 1);
    }
    this.movers.length = 0;
  }
}

const MODE_SIT = 3; // crowd.js MODE (a circle of imports otherwise)
const MODE_IDLE = 4;
const _w = { x: 0, y: 0, z: 0, yaw: 0, v: 0, step: 1, sit: 0 };

/** How many have come to a show, 0..1: they gather before it and leave after it. @param {Object} [W] ctx.world.fireworks */
export function saluteShare(W) {
  if (!W || !W.place || !W.next) return 0;
  const m = W.next.since / 60; // minutes since the first shell
  const end = W.next.length / 60;
  if (!(m > -WATCH_BEFORE) || m > end + WATCH_AFTER) return 0;
  const come = m < -6 ? 0.2 + (0.8 * (m + WATCH_BEFORE)) / (WATCH_BEFORE - 6) : 1;
  return m > end ? come * (1 - (m - end) / WATCH_AFTER) : come;
}

/**
 * Where somebody who moves is at `t` seconds of the crowd's clock.
 * @param {Object} m a mover of `Feast.movers` @param {number} t @param {Object} o out: x, y, z, yaw, v, step, sit
 */
export function place(m, t, o) {
  if (m.how === RINK) {
    // round an oval; the angle runs a little faster along the short ends, which is what skaters do as well
    const L2 = Math.PI * (m.a + m.b);
    const u = ((((t * m.v) / L2 + m.t0) % 1) + 1) % 1;
    const a = u * TAU;
    // (a sway from foot to foot)
    const w = 0.12 * Math.sin((t * m.v * TAU) / GLIDE + m.t0 * 40);
    const lx = Math.cos(a) * (m.a + w);
    const lz = Math.sin(a) * (m.b + w);
    const hx = -Math.sin(a) * m.a;
    const hz = Math.cos(a) * m.b;
    o.x = m.x + lx * m.cs + lz * m.sn;
    o.z = m.z - lx * m.sn + lz * m.cs;
    o.y = m.y;
    o.yaw = yawOf(hx * m.cs + hz * m.sn, -hx * m.sn + hz * m.cs);
    o.v = m.v;
    o.step = GLIDE;
    o.sit = 0;
    return o;
  }
  if (m.how === RIDE) {
    const turn = m.F.carousel.turn;
    const a = m.a + turn;
    o.x = m.x + Math.sin(a) * m.r;
    o.z = m.z + Math.cos(a) * m.r;
    o.y = m.y + m.up * Math.sin(turn * 9 + m.ph);
    o.yaw = yawOf(Math.cos(a), -Math.sin(a));
    o.v = 0;
    o.step = 1;
    o.sit = 1;
    return o;
  }
  // the slide: down 9 s, up on the feet, aside, back along it, round to the stair, up, a wait for the turn
  const len = SLIDE.L;
  const w = SLIDE.w / 2 + 1.3;
  const back = len + 8;
  const lane = -2.475 + m.lane * 1.65;
  const T1 = 9;
  const T2 = T1 + 2.2;
  const T3 = T2 + (w + 3) / m.v;
  const T4 = T3 + (back + 1.5) / m.v;
  const T5 = T4 + w / m.v;
  const T6 = T5 + 8.6 / (m.v * 0.6);
  const T7 = T6 + 5;
  const u = ((((t / T7 + m.t0) % 1) + 1) % 1) * T7;
  let x;
  let z;
  let hx = 0;
  let hz = 0;
  let y = NaN;
  o.v = m.v;
  o.step = 1.35;
  o.sit = 0;
  if (u < T2) {
    // faster and faster, then the flat run-out stops them
    const k = Math.min(1, u / T1);
    const s = k * k * (3 - 2 * k) * 0.55 + 0.45 * k ** 1.6;
    x = len - 3 - (len - 6) * s;
    z = lane;
    hx = -1;
    y = slideHeight(x);
    o.v = 0;
    if (u < T1 + 0.8) o.sit = SLIDE_SIT;
  } else if (u < T3) {
    const k = (u - T2) / (T3 - T2);
    x = 3 - 4.5 * Math.min(1, k * 2);
    z = lane + (m.side * w - lane) * Math.max(0, k * 2 - 1);
    if (k < 0.5) hx = -1;
    else hz = m.side;
    y = k < 0.5 ? 0.35 * (1 - k * 2) : 0;
  } else if (u < T4) {
    x = -1.5 + ((back + 1.5) * (u - T3)) / (T4 - T3);
    z = m.side * w;
    hx = 1;
    y = 0;
  } else if (u < T5) {
    x = back;
    z = m.side * w * (1 - (u - T4) / (T5 - T4)) + 0.5 * m.side * ((u - T4) / (T5 - T4));
    hz = -m.side;
    y = 0;
  } else if (u < T6) {
    const k = (u - T5) / (T6 - T5);
    x = back - (back - len + 0.6) * k;
    z = 0.5 * m.side;
    hx = -1;
    const top = slideHeight(len);
    y = clamp(top * (1 - (x - len) / 6.6), 0, top);
    o.v = m.v * 0.6;
    o.step = 0.9;
  } else {
    // on the platform, to the start of the lane
    const k = Math.min(1, (u - T6) / 2.5);
    x = len - 0.6 - 2.4 * k;
    z = 0.5 * m.side + (lane - 0.5 * m.side) * k;
    hx = -1;
    y = slideHeight(len);
    if (k >= 1) o.v = 0;
  }
  // the model's +x runs up the slide `(ux, uz)`, its +z to the left of that: `(-uz, ux)`
  o.x = m.x + m.ux * x - m.uz * z;
  o.z = m.z + m.uz * x + m.ux * z;
  o.y = m.y + y;
  o.yaw = yawOf(m.ux * hx - m.uz * hz, m.uz * hx + m.ux * hz);
  return o;
}

const SLIDE_SIT = lowSeat(0.05);
