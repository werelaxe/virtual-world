/**
 * Fireworks (system `fireworks`, `ctx.world.fireworks`): shells over the river on the nights of the year that have a
 * show, their light on the city, their smoke and sound, and the open fires that burn on the same holidays.
 *
 * - When and where is data: src/cities/<id>/salute.js. What is fired is a programme written once from the id of the show
 *   (fireworks/show.js); the stars and the smoke are computed on the GPU (fireworks/batch.js).
 * - The clock of the city runs the show. A second of the picture is a function of the clock alone, so a frame taken at a
 *   given hour is always the same. When the clock runs faster, shells leave the ground faster but burn as they do; when
 *   it stands still during a show, the show goes on (and starts again), for whoever stopped the evening to watch it.
 * - The light: a burst adds to the second hemisphere light (`sky-side`, lighting.js), which is turned towards it for that
 *   moment. So fronts and ground that see the river flare up in its colour, yards and the backs of houses do not.
 *   Lighting sets that light afresh every frame; this system runs after it. The water mirrors the stars by itself.
 *
 * ```js
 * const X = ctx.world.fireworks;
 * X.active          // a show is on
 * X.place           // {x, y, z} world: where the mortars stand
 * X.next            // {id, name, since, length}: the show that is on or nearest within two hours, else null.
 *                   //   since: seconds since its first shell (negative before it), length: seconds
 * X.flash           // 0..: how strongly the shells light the city right now
 * X.torches         // the fires on the columns burn
 * ```
 * Events: `fireworks:start` / `fireworks:end` `{id, name}`.
 */
import { Group, Vector2, Vector3, Color } from 'three';
import { hashFloat } from '../core/rng.js';
import { FireworksBatch } from './fireworks/batch.js';
import { FireworksSound } from './fireworks/sound.js';
import { Torches } from './fireworks/torches.js';
import { fmtClock } from '../ui/text.js';
import { writeShow, showAt, burnsAt, flashOf, COLOURS } from './fireworks/show.js';

const CITIES = import.meta.glob('../cities/*/salute.js');
const CATEGORY = 'Графика';

const SETTINGS = [
  {
    key: 'fireworks.on',
    label: 'Салюты',
    category: 'Жизнь города',
    type: 'bool',
    default: true,
  },
  {
    key: 'fireworks.distance',
    label: 'Дальность салюта',
    category: CATEGORY,
    type: 'range',
    min: 1000,
    max: 8000,
    step: 500,
    unit: 'м',
    default: 5000,
    presets: { low: 2500, medium: 4000, high: 5000, ultra: 8000 },
  },
  {
    key: 'fireworks.stars',
    label: 'Подробность салюта',
    description: 'Доля огней в каждом залпе и дым',
    category: CATEGORY,
    type: 'range',
    min: 0.3,
    max: 1,
    step: 0.1,
    default: 0.9,
    presets: { low: 0.4, medium: 0.6, high: 0.9, ultra: 1 },
  },
];

/** Light of a star, and of its burst on the smoke and on the city (tuned by pictures against life.md 10.3). */
const GLOW = 2.7;
const ON_SMOKE = 0.5;
const ON_CITY = 0.18;
/** At this distance from the beach the city gets half the light. */
const HALF_AT = 900;
/** Longest life of a shell with its way up, s: what a picture of one second has to look back. */
const LONGEST = 14;
const SMOKE_BACK = 46;

const _v2 = new Vector2();
const _sum = new Color();
const _dir = new Vector3();
const _p = { x: 0, y: 0, z: 0 };

export default {
  id: 'fireworks',
  deps: ['lighting'],

  async init(ctx) {
    this._off = [];
    const load = CITIES[`../cities/${ctx.city.id}/salute.js`];
    if (!load) return; // no shows, no settings for them
    for (const s of SETTINGS) ctx.settings.define(s);
    const city = (this.city = (await load()).default);
    ctx.settings.define({ ...SETTINGS[0], description: city.about });
    const ground = ctx.world && ctx.world.ground;
    this.place = { x: city.place.e, y: 0.5, z: -city.place.n };
    const h = ground && ground.heightAt ? ground.heightAt(this.place.x, this.place.z) : NaN;
    if (Number.isFinite(h) && h > -1) this.place.y = h;

    this.root = new Group();
    this.root.name = 'fireworks';
    ctx.scene.add(this.root);
    this.batch = new FireworksBatch(ctx.env);
    this.root.add(this.batch.smokeMesh, this.batch.starMesh);
    this.torches = new Torches(city.torches.at.map((p) => ({ x: p.e, y: p.y, z: -p.n })), city.torches.height, ctx.env);
    this.root.add(this.torches.mesh);
    this.sound = new FireworksSound(ctx);

    this._shows = new Map();
    /** Shells in the air: the shell and the second of `_now` when it left the ground. @type {{s: Object, at: number, burst: boolean}[]} */
    this._live = [];
    this._free = [];
    this._now = 0;
    this._T = NaN;
    this._own = NaN;
    this._flushAt = 0;
    this._told = '';
    this.stats = { shells: 0, stars: 0, triangles: 0 };
    ctx.world.fireworks = { active: false, place: this.place, next: null, flash: 0, torches: false, stats: () => ({ ...this.stats, sound: { ...this.sound.played } }) };
    this._next = { id: '', name: '', since: 0, length: 0 };
    const stars = () => {
      const q = ctx.settings.get('fireworks.stars');
      this.batch.setStars(q);
      this.batch.smokeMaterial.uniforms.uSmoke.value = q < 0.35 ? 0 : 1;
    };
    stars();
    this._off.push(ctx.settings.onChange('fireworks.stars', stars));
  },

  _show(show) {
    let w = this._shows.get(show.id);
    if (!w) this._shows.set(show.id, (w = writeShow(show, this.city.spread)));
    return w;
  },

  /** World place of the burst of a shell. */
  _at(s, out) {
    out.x = this.place.x + s.x + s.dx;
    out.y = this.place.y + s.h;
    out.z = this.place.z + s.z;
    return out;
  },

  /** Everything of the show as it is at second `T`, without sound: after a jump of the clock, and in still pictures. */
  _join(show, T) {
    const { shells } = this._show(show);
    this._live.length = 0;
    this.batch.clearSmoke();
    for (const s of shells) {
      if (s.t > T) break;
      const age = T - s.t;
      if (age < LONGEST) this._live.push({ s, at: this._now - age, burst: age >= s.rise });
      if (age >= s.rise && age - s.rise < SMOKE_BACK) this._smoke(s, this._now - age + s.rise);
    }
  },

  _smoke(s, born) {
    const p = this._at(s, _p);
    this.batch.smoke(s, p.x, p.y, p.z, born, hashFloat);
  },

  update(dt, ctx) {
    if (!this.city) return;
    const { env, settings, camera, renderer } = ctx;
    const api = ctx.world.fireworks;
    const on = settings.get('fireworks.on');
    const reach = settings.get('fireworks.distance');
    const cam = camera.position;
    const dx = cam.x - this.place.x;
    const dz = cam.z - this.place.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    renderer.getDrawingBufferSize(_v2);

    /* ---- the fires on the columns */
    const burn = on && dist < reach && burnsAt(this.city.torches.burn, env.dayOfYear, env.time);
    if (burn !== api.torches || burn) this.torches.set(burn, ctx.world.lampLight, _v2.y);
    api.torches = burn;

    /* ---- which show, and which second of it */
    const near = on ? showAt(this.city.shows, env.dayOfYear, env.time) : null;
    if (near) {
      const n = this._next;
      n.id = near.show.id;
      n.name = near.show.name;
      n.since = near.since;
      n.length = near.show.minutes * 60;
      api.next = n;
    } else {
      api.next = null;
      this._told = '';
    }
    const show = near && near.show;
    const playing = !!show && near.since >= 0 && near.since < show.minutes * 60;
    if (playing !== api.active) {
      api.active = playing;
      ctx.events.emit(playing ? 'fireworks:start' : 'fireworks:end', { id: this._next.id, name: this._next.name });
    }
    api.flash = 0;
    const seen = dist < reach;
    if (show && seen && this._told !== show.id && !env.clockLocked && near.since > -960 && near.since < show.minutes * 40) {
      // once: whoever has set this evening should not miss it in a side street
      this._told = show.id;
      const ui = ctx.ui;
      if (ui && ui.toast) ui.toast(`${show.name}${playing ? '' : ` — в ${fmtClock(show.at)}`}. Лучше всего видно ${this.city.from}.`, { id: 'fireworks', ms: 9000 });
      else this._told = '';
    }
    if (!near || !seen || (!playing && !this._live.length && !this.batch.smokeMesh.visible)) {
      if (this._live.length || this.batch.starMesh.visible || this.batch.smokeMesh.visible) {
        this._live.length = 0;
        this.batch.clearSmoke();
        this.batch.begin();
        this.batch.end(this._now, _v2.y);
      }
      // the seconds before the first shell count, or the first volley would be taken for a jump of the clock
      const soon = !!near && seen && near.since < 0 && near.since > -3 * Math.max(1, env.timeScale);
      this._T = soon ? near.since : NaN;
      if (soon) this._what = show;
      return;
    }

    /* ---- the clock of the show */
    const still = env.clockLocked;
    if (!still) this._now += dt;
    let T = near.since;
    const scale = env.timeScale;
    if (!still && scale === 0 && playing) {
      // the clock stands: the show runs by itself from here, round and round
      if (!Number.isFinite(this._own)) this._own = T;
      this._own += dt;
      if (this._own > show.minutes * 60 + 8) this._own = 0;
      T = this._own;
    } else this._own = NaN;
    const step = T - this._T;
    if (show !== this._what || !(step >= 0) || step > 2 + dt * Math.max(1, scale) * 1.5) {
      this._what = show;
      this._join(show, T);
    } else if (step > 0) this._fire(show, this._T, T, scale);
    this._T = T;

    this._burn(env, dist, cam, api, ctx);
  },

  /** Shells and guns of the seconds (a, b] of the show. */
  _fire(show, a, b, scale) {
    const { shells, volleys } = this._show(show);
    const quick = Math.max(1, scale);
    // (the programme is in order: find the first by halving)
    let lo = 0;
    let hi = shells.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (shells[m].t > a) hi = m;
      else lo = m + 1;
    }
    for (; lo < shells.length && shells[lo].t <= b; lo++) {
      if (this._live.length >= 30) continue;
      const s = shells[lo];
      const e = this._free.pop() || { s: null, at: 0, burst: false };
      e.s = s;
      e.at = this._now - (b - s.t) / quick;
      e.burst = false;
      this._live.push(e);
      if (quick < 30 && s.kind !== 7) this.sound.lift({ x: this.place.x + s.x, y: this.place.y, z: this.place.z + s.z }, 0.6 + 0.5 * s.seed);
    }
    for (const t of volleys) if (t > a && t <= b) this.sound.gun(this.place);
  },

  /** Draw what is in the air, light the smoke and the city. */
  _burn(env, dist, cam, api, ctx) {
    const B = this.batch;
    const live = this._live;
    B.begin();
    _sum.setRGB(0, 0, 0);
    let total = 0;
    let lit = 0;
    let tx = 0;
    let ty = 0;
    let tz = 0;
    for (let i = 0; i < B.lit.length; i++) B.litC[i].set(0, 0, 0);
    for (let i = live.length - 1; i >= 0; i--) {
      const e = live[i];
      const s = e.s;
      const age = this._now - e.at - s.rise;
      if (age > s.life) {
        this._free.push(e);
        live[i] = live[live.length - 1];
        live.pop();
        continue;
      }
      const p = this._at(s, _p);
      if (age >= 0 && !e.burst) {
        e.burst = true;
        this._smoke(s, this._now - age);
        this.sound.burst(s, p, this._now);
        this._startle(ctx, cam);
      }
      B.add(s, p.x, p.y, p.z, age, GLOW);
      const f = flashOf(s, age);
      if (f <= 0.01) continue;
      const c = COLOURS[age / s.life > 0.47 ? s.b : s.a];
      // the first moment is white, and a star keeps a white heart: full colour would paint the snow on the trees pink
      const w = age < 0.2 ? 1 - age * 3.5 : 0.3;
      const r = f * (c[0] + (1 - c[0]) * w);
      const g = f * (c[1] + (1 - c[1]) * w);
      const b = f * (c[2] + (1 - c[2]) * w);
      _sum.r += r;
      _sum.g += g;
      _sum.b += b;
      total += f;
      tx += p.x * f;
      ty += p.y * f;
      tz += p.z * f;
      // the smoke knows the brightest few
      let k = lit < B.lit.length ? lit++ : -1;
      if (k < 0) for (let q = 0; q < B.lit.length; q++) if (B.lit[q].f < f && (k < 0 || B.lit[q].f < B.lit[k].f)) k = q;
      if (k >= 0) {
        B.lit[k].set(p.x, p.y, p.z, s.R * 0.9);
        B.lit[k].f = f;
        B.litC[k].set(r, g, b).multiplyScalar(ON_SMOKE);
      }
    }
    const W = env.wind;
    // two hundred metres up it blows half as hard again; a show is not fired into a dead calm sky
    B.drift.set(W.x * 1.5 + 0.6, 0.15, W.z * 1.5);
    B.end(this._now, _v2.y);

    /* ---- the light on the city */
    const at = 1 / (1 + (dist / HALF_AT) ** 2);
    api.flash = total * at;
    const side = this._side || (this._side = ctx.scene.getObjectByName('sky-side'));
    if (side && total > 0.01 && side.intensity > 0) {
      const k = (ON_CITY * at * (0.35 + 0.65 * env.night)) / side.intensity * Math.PI;
      const was = side.color.r + side.color.g + side.color.b;
      const add = (_sum.r + _sum.g + _sum.b) * k;
      side.color.r += _sum.r * k;
      side.color.g += _sum.g * k;
      side.color.b += _sum.b * k;
      _dir.set(tx / total - cam.x, Math.max(60, ty / total - cam.y), tz / total - cam.z).normalize();
      const u = add / Math.max(1e-6, add + was);
      side.position.lerp(_dir, u);
      // what the shells throw onto the ground comes back a little
      side.groundColor.r += _sum.r * k * 0.12;
      side.groundColor.g += _sum.g * k * 0.12;
      side.groundColor.b += _sum.b * k * 0.12;
    }
    const S = this.stats;
    S.shells = B.count;
    S.stars = B.count * B.stars;
    S.triangles = S.stars * B.trianglesPer + (B.smokeMesh.visible ? 264 : 0);
  },

  /** The birds of the river and of the square go up. */
  _startle(ctx, cam) {
    if (this._now < this._flushAt) return;
    this._flushAt = this._now + 9;
    const Q = ctx.world.birds;
    if (!Q || !Q.flushAt) return;
    Q.flushAt(this.place.x, this.place.z, 220);
    Q.flushAt(cam.x, cam.z, 70);
  },

  dispose() {
    for (const f of this._off || []) f && f();
    if (this.batch) this.batch.dispose();
    if (this.torches) this.torches.dispose();
    if (this.root) this.root.removeFromParent();
    this.batch = this.torches = this.root = this.city = this._side = null;
  },
};
