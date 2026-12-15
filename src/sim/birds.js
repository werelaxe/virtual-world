/**
 * The birds of the city (system `birds`, `ctx.world.birds`). See src/sim/birds/ for the parts:
 *
 * - species.js  species, plumages, who is out at which hour, season and weather (docs/style/life.md 7.1, 2);
 * - sites.js    where they live, read from each tile's data in a worker (`birds.sites`);
 * - flocks.js   the groups near the player and their behaviour; flight.js their paths;
 * - sky.js      far flocks over the roofs, gulls over distant water, swifts;
 * - models.js / render.js  procedural models and the instanced drawing (8 draw calls at most);
 * - lineup.js   a row of posed birds for looking at the models.
 *
 * Settings: `birds.density`, `birds.distance` (birds on the ground and on perches), `birds.skyDistance`
 * (birds in the air; gulls a third further).
 *
 * ```js
 * const B = ctx.world.birds;
 * B.stats();                       // { birds, groups, active, flying, sky, triangles, draws, ... }
 * B.flushAt(x, z, radius);         // something startled the birds there (a car horn, a dog, a firework)
 * B.lineup([{ look: B.LOOK.CROW, x, y, z, yaw, pose: 'walk' }]);   // model inspection
 * ```
 */
import { Vector3 } from 'three';
import { BirdRenderer } from './birds/render.js';
import { Lineup } from './birds/lineup.js';
import { LOOK, LOOKS, SP, SPECIES, NOON_GUN, presence } from './birds/species.js';
import { Flocks, ST } from './birds/flocks.js';
import { SkyBirds } from './birds/sky.js';
import { KIND } from './birds/sites.js';

/** Calls are heard to this distance (gulls further), metres (life.md 13: sound emitters 150 m). */
const HEAR = 150;

let renderer = null;
let lineup = null;
let flocks = null;
let sky = null;
let offs = [];

function defineSettings(settings) {
  settings.define({
    key: 'birds.density',
    label: 'Птицы: сколько их',
    description: 'Доля настоящего числа голубей, чаек, ворон, воробьёв и уток',
    category: 'Жизнь города',
    type: 'range',
    min: 0,
    max: 1.5,
    step: 0.05,
    default: 0.7,
    presets: { low: 0.35, medium: 0.5, high: 0.7, ultra: 1.0 },
  });
  settings.define({
    key: 'birds.distance',
    label: 'Птицы: дальность на земле',
    description: 'До этого расстояния видны и живут птицы на земле, на карнизах и на воде',
    category: 'Жизнь города',
    type: 'range',
    min: 40,
    max: 300,
    step: 10,
    unit: 'м',
    default: 150,
    presets: { low: 70, medium: 110, high: 150, ultra: 220 },
  });
  settings.define({
    key: 'birds.skyDistance',
    label: 'Птицы: дальность стай в небе',
    description: 'До этого расстояния видны стаи в воздухе; чайки над водой — на треть дальше',
    category: 'Жизнь города',
    type: 'range',
    min: 150,
    max: 1200,
    step: 50,
    unit: 'м',
    default: 600,
    presets: { low: 300, medium: 450, high: 600, ultra: 900 },
  });
}

/**
 * Top of the nearest parapet or railing: the collision walls of the embankments are low solids standing on
 * the pavement, and their top is where a gull stands.
 * @param {import('../world/query.js').QueryStore} store
 */
function makeRailQuery(store) {
  return (x, z, r, gy, out) => {
    const sets = store && store.solidsAt(x, z);
    if (!sets) return false;
    let best = r * r;
    let found = false;
    for (let k = 0; k < sets.length; k++) {
      const s = sets[k];
      const g = s.segGrid;
      if (!g) continue;
      const lx = x - s.ox;
      const lz = z - s.oz;
      const c0 = Math.max(0, Math.floor((lx - r - g.minX) / g.cell));
      const c1 = Math.min(g.cols - 1, Math.floor((lx + r - g.minX) / g.cell));
      const r0 = Math.max(0, Math.floor((lz - r - g.minZ) / g.cell));
      const r1 = Math.min(g.rows - 1, Math.floor((lz + r - g.minZ) / g.cell));
      const segs = s.segs;
      for (let rr = r0; rr <= r1; rr++) {
        for (let cc = c0; cc <= c1; cc++) {
          const ci = rr * g.cols + cc;
          for (let q = g.start[ci], e = g.start[ci + 1]; q < e; q++) {
            const o = g.items[q] * 6;
            const top = segs[o + 5];
            if (top < gy + 0.55 || top > gy + 1.9 || segs[o + 4] > gy + 0.6) continue;
            const ax = segs[o];
            const az = segs[o + 1];
            const dx = segs[o + 2] - ax;
            const dz = segs[o + 3] - az;
            const l2 = dx * dx + dz * dz;
            if (l2 < 1e-6) continue;
            let t = ((lx - ax) * dx + (lz - az) * dz) / l2;
            t = t < 0.05 ? 0.05 : t > 0.95 ? 0.95 : t;
            const px = ax + dx * t;
            const pz = az + dz * t;
            const d2 = (px - lx) ** 2 + (pz - lz) ** 2;
            if (d2 < best) {
              best = d2;
              found = true;
              out.x = px + s.ox;
              out.y = top;
              out.z = pz + s.oz;
            }
          }
        }
      }
    }
    return found;
  };
}

export default {
  id: 'birds',
  deps: ['tiles'],

  async init(ctx) {
    defineSettings(ctx.settings);
    const city = ctx.city;
    const T = city.tileSize;
    renderer = new BirdRenderer(ctx);
    lineup = new Lineup();
    const tiles = ctx.world.tiles;

    // ---- what the birds ask the world
    const rail = makeRailQuery(tiles && tiles.query);
    const W = {
      ground: (x, z, yRef) => (ctx.world.ground ? ctx.world.ground.heightAt(x, z, yRef) : city.curbHeight),
      top: (x, z) => (ctx.world.ground ? ctx.world.ground.heightAt(x, z) : 0),
      isWater: (x, z) => {
        const w = ctx.world.water;
        if (w && typeof w.isWater === 'function') return w.isWater(x, z);
        return ctx.world.ground ? ctx.world.ground.surfaceAt(x, z).water : false;
      },
      waterY: (x, z) => {
        const w = ctx.world.water;
        return w && typeof w.heightAt === 'function' ? w.heightAt(x, z) : city.waterLevel;
      },
      frozen: (x, z) => {
        const w = ctx.world.water;
        return !!(w && typeof w.frozenAt === 'function' && w.frozenAt(x, z));
      },
      rail,
    };

    // ---- sound: through ctx.audio when it is there (src/audio/audio.js), checked at every call
    let soundBudget = 0;
    const sound = (name, x, y, z, gain) => {
      const A = ctx.audio;
      if (!A || typeof A.playAt !== 'function' || soundBudget <= 0) return;
      const cam = ctx.camera.position;
      const far = name === 'gull' ? HEAR * 1.6 : HEAR;
      if ((x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2 > far * far) return;
      soundBudget--;
      try {
        A.playAt(`birds.${name}`, { x, y, z }, { gain });
      } catch (err) {
        /* a sound that cannot play is not worth a broken frame */
      }
    };

    flocks = new Flocks(W, { sound });
    sky = new SkyBirds(W);
    const gun = NOON_GUN[city.id];
    if (gun) {
      const p = city.toWorld(gun.lat, gun.lon);
      flocks.gun = { x: p.x, z: p.z, range: gun.range };
    }
    // HOOK (boats): black-headed gulls follow excursion boats. Expected `ctx.world.boats.near(x, z, r, out)`
    // filling `out` with `{x, z, hx, hz, speed}` (hx, hz the unit heading) and returning the count.
    flocks.boats = (x, z, r, out) => {
      const B = ctx.world.boats;
      return B && typeof B.near === 'function' ? B.near(x, z, r, out) | 0 : 0;
    };

    // ---- sites of the tiles at near level, computed in a worker
    const pending = new Map();
    const request = (tile) => {
      if (!tile || !tile.bytes || pending.has(tile.key)) return;
      const ac = new AbortController();
      pending.set(tile.key, ac);
      const bytes = tile.bytes.slice();
      ctx.workers
        .call('birds.sites', { bytes, tileSize: T }, { transfer: [bytes.buffer], priority: -1, signal: ac.signal })
        .then((res) => {
          if (pending.get(tile.key) !== ac) return;
          pending.delete(tile.key);
          if (flocks && res && Array.isArray(res.sites)) flocks.addTile(tile.key, res.sites);
        })
        .catch((err) => {
          if (pending.get(tile.key) === ac) pending.delete(tile.key);
          if (err && err.name !== 'AbortError') console.warn('[birds] sites', tile.key, err);
        });
    };
    const drop = (key) => {
      const ac = pending.get(key);
      if (ac) {
        ac.abort();
        pending.delete(key);
      }
      if (flocks) flocks.removeTile(key);
    };
    offs.push(
      ctx.events.on('tile:loaded', (e) => {
        if (e.lod === 'near') request(e.tile);
      }),
    );
    offs.push(
      ctx.events.on('tile:unloaded', (e) => {
        if (e.lod === 'near' && e.nextLod !== 'near') drop(e.key);
      }),
    );
    if (tiles) tiles.forEach((t) => t.lod === 'near' && request(t));

    // ---- settings
    const apply = () => {
      const s = ctx.settings;
      const density = s.get('birds.density');
      const distance = s.get('birds.distance');
      const skyD = s.get('birds.skyDistance');
      flocks.density = sky.density = density;
      const D = flocks.draw;
      D.distance = distance;
      D.sky = Math.max(skyD, distance);
      D.full = Math.min(80, Math.max(20, distance * 0.4));
      D.sprite = Math.max(120, Math.min(260, D.sky * 0.33));
    };
    apply();
    for (const k of ['birds.density', 'birds.distance', 'birds.skyDistance']) offs.push(ctx.settings.onChange(k, apply));

    this._ctx = ctx;
    this._threat = { x: 0, y: 0, z: 0, speed: 0, flying: false, still: 0 };
    this._view = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1, tan: 0.7 };
    this._dir = new Vector3();
    this._presT = 0;
    this._pres = presence({ day: 172, hour: 12, sunAlt: 30 });
    this._soundT = 0;
    this._setBudget = (n) => {
      soundBudget = n;
    };
    this._ms = 0;

    const self = this;
    ctx.world.birds = {
      LOOK,
      LOOKS,
      SP,
      SPECIES,
      KIND,
      ST,
      flocks,
      sky,
      lineup: (items) => lineup.set(items),
      /** Startle the birds around a point (a horn, a dog, a firework): they take off as from a runner. */
      flushAt(x, z, radius = 8) {
        const t = { x, y: W.ground(x, z, 6), z, speed: 5, flying: false, still: 0 };
        for (const g of flocks.active) {
          if (Math.hypot(g.x - x, g.z - z) > radius + g.r) continue;
          if (g.kind === KIND.PIGEON || g.kind === KIND.LEDGE) flocks._flush(g, t, g.x, g.z, 25);
        }
      },
      stats: () => ({
        ...flocks.counts,
        sky: sky.counts.birds,
        skyFlocks: sky.counts.flocks,
        ...renderer.stats(),
        ms: Math.round(self._ms * 1000) / 1000,
      }),
    };
  },

  update(dt, ctx) {
    const t0 = performance.now();
    const env = ctx.env;
    // who is out: refreshed every second
    this._presT -= dt;
    if (this._presT <= 0) {
      this._presT = 1;
      const w = env.wind;
      presence(
        {
          day: env.dayOfYear,
          hour: env.time,
          sunAlt: (env.sunAltitude * 180) / Math.PI,
          rain: env.rain,
          snow: env.snow,
          wind: Math.hypot(w.x, w.z),
        },
        this._pres,
      );
    }
    for (const sim of [flocks, sky]) {
      sim.pres = this._pres;
      sim.day = env.dayOfYear;
      sim.wind.x = env.wind.x;
      sim.wind.z = env.wind.z;
    }
    flocks.hour = env.time;

    // the player, as the birds see him
    const p = ctx.player;
    const th = this._threat;
    const flying = p.mode === 'fly' && !p.grounded;
    const speed = Math.hypot(p.velocity.x, p.velocity.z, flying ? p.velocity.y : 0);
    th.flying = flying;
    th.speed = speed;
    th.still = speed < 0.25 ? th.still + dt : 0;
    if (flying) {
      th.x = ctx.camera.position.x;
      th.y = ctx.camera.position.y;
      th.z = ctx.camera.position.z;
    } else {
      th.x = p.position.x;
      th.y = p.position.y;
      th.z = p.position.z;
    }
    // HOOK (cars): when the traffic system offers positions of moving vehicles, a car passing within 3 m of a
    // pigeon flock on the roadway should flush it like a runner (ctx.world.birds.flushAt from there, or here).

    // the camera, for drawing and for choosing where arrivals come from
    const cam = ctx.camera;
    const v = this._view;
    v.x = cam.position.x;
    v.y = cam.position.y;
    v.z = cam.position.z;
    cam.getWorldDirection(this._dir);
    v.fx = this._dir.x;
    v.fy = this._dir.y;
    v.fz = this._dir.z;
    v.tan = Math.tan((cam.fov * Math.PI) / 360) * Math.sqrt(1 + cam.aspect * cam.aspect) * 1.05;

    this._soundT -= dt;
    if (this._soundT <= 0) {
      this._soundT = 0.25;
      this._setBudget(2);
    }

    flocks.update(dt, th, v);
    sky.update(dt, v, flocks.draw.sky);

    renderer.begin();
    flocks.write(renderer, v);
    sky.write(renderer, v, flocks.draw);
    lineup.write(renderer, dt);
    renderer.commit();
    this._ms += (performance.now() - t0 - this._ms) * 0.05;
  },

  dispose() {
    for (const off of offs) off();
    offs = [];
    if (renderer) renderer.dispose();
    renderer = null;
    lineup = null;
    flocks = null;
    sky = null;
  },
};
