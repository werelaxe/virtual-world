/**
 * System `animals`: the small ground animals of the city, rats and cats (docs/style/life.md §7.2, §7.3, §13).
 *
 * - animals/species.js  sizes, coats, gaits, who is out when (pure).
 * - animals/models.js   the procedural rat and cat in their rest pose (pure typed arrays).
 * - animals/pose.js     postures and gaits packed per instance for the vertex shader (pure).
 * - animals/render.js   four draws: rats, cats (re-posed in the vertex shader), eye glints, dark decals
 *                       (contact shadows, basement vents, drain outlets, burrows).
 * - animals/sites.js    where they live on a tile: yards, walls, holes, bins, sills, arches, banks, hedges
 *                       (worker task `animals.sites`, src/workers/tasks/animals.js).
 * - animals/sim.js      who is out and what they do; the city's own cats stand in `animals` of its module.
 * - animals/lineup.js   a row of posed animals for looking at the models.
 *
 * ```js
 * const A = ctx.world.animals;
 * A.stats();                                         // { rats, cats, drawnRats, drawnCats, triangles, draws, ms, ... }
 * A.lineup([{ kind: 'cat', look: A.COAT.tabby, x, y, z, yaw, pose: 'sit' }]);   // inspection; [] ends
 * A.rats() / A.cats()                                // the live agents (read only)
 * A.bins(x, z, r)                                    // container spots of the yards near a point (the rows of
 *                                                    // containers are drawn here until a props system sets
 *                                                    // `ctx.world.props.drawsBins`)
 * ```
 *
 * Settings (category «Жизнь города»): `animals.ratDensity`, `animals.catDensity`, `animals.ratDistance`,
 * `animals.catDistance`. Hooks used when present (checked at every call): `ctx.audio.playAt` (rat squeaks,
 * meows, a cat fight at night), `ctx.world.traffic.parked` (cats on bonnets), `ctx.world.birds` (cats watch the
 * pigeons and send them up), `ctx.world.collision`, `ctx.world.water`, `ctx.world.props` (benches, manholes).
 */
import { Frustum, Matrix4, Sphere, Vector3 } from 'three';
import { AnimalRenderer, DECAL } from './animals/render.js';
import { Lineup } from './animals/lineup.js';
import { AnimalSim, CST, RST, SEAT } from './animals/sim.js';
import { theCity } from '../cities/index.js';
import { COAT, CAT_COATS, RAT_LOOKS } from './animals/species.js';
import { eyesWorld } from './animals/pose.js';
import { animalModel } from './animals/models.js';
import { HOLE, S as SITE } from './animals/sites.js';
import { BIN_LAYOUT_STRIDE, layoutBins } from './animals/bins.js';

let renderer = null;
let lineup = null;
let sim = null;
let offs = [];

const HEAR = 35;

function defineSettings(settings) {
  settings.define({
    key: 'animals.ratDensity',
    label: 'Крысы: сколько их',
    description: 'Множитель на то, как часто крысы выходят из подвалов, у воды и у кустов (0 — нет крыс)',
    category: 'Жизнь города',
    type: 'range',
    min: 0,
    max: 3,
    step: 0.1,
    default: 1,
    presets: { low: 0.5, medium: 0.8, high: 1, ultra: 1.3 },
  });
  settings.define({
    key: 'animals.catDensity',
    label: 'Кошки: сколько их',
    description: 'Множитель на число дворовых кошек (по умолчанию кошка в каждом третьем дворе)',
    category: 'Жизнь города',
    type: 'range',
    min: 0,
    max: 3,
    step: 0.1,
    default: 1,
    presets: { low: 0.5, medium: 0.8, high: 1, ultra: 1.3 },
  });
  settings.define({
    key: 'animals.ratDistance',
    label: 'Крысы: дальность',
    description: 'До этого расстояния крысы видны и живут',
    category: 'Жизнь города',
    type: 'range',
    min: 15,
    max: 60,
    step: 5,
    unit: 'м',
    default: 40,
    presets: { low: 20, medium: 30, high: 40, ultra: 50 },
  });
  settings.define({
    key: 'animals.catDistance',
    label: 'Кошки: дальность',
    description: 'До этого расстояния кошки видны и живут',
    category: 'Жизнь города',
    type: 'range',
    min: 15,
    max: 80,
    step: 5,
    unit: 'м',
    default: 50,
    presets: { low: 25, medium: 40, high: 50, ultra: 60 },
  });
}

const _frustum = new Frustum();
const _m = new Matrix4();
const _sphere = new Sphere(new Vector3(), 1);
const _eyeR = { x: 0, y: 0, z: 0 };
const _eyeL = { x: 0, y: 0, z: 0 };
const _dir = { x: 0, z: 0 };
const _holes = Array.from({ length: 160 }, () => ({ kind: 0, x: 0, y: 0, z: 0, nx: 0, nz: 1, size: 0.2, d2: 0, ground: true, wy: 0 }));
const byD2 = (a, b) => a.d2 - b.d2;

export default {
  id: 'animals',
  deps: ['tiles'],

  async init(ctx) {
    defineSettings(ctx.settings);
    const city = ctx.city;
    const T = city.tileSize;
    renderer = new AnimalRenderer(ctx, { rat: 14, cat: 14, glint: 32, decal: 120 });
    lineup = new Lineup();
    this._ms = 0;
    this._holeT = 0;
    this._holeN = 0;
    this._holeList = [];
    /** @type {Map<string, Float32Array>} the garbage containers of each near tile (bins.js layout records) */
    this._containers = new Map();

    // parked cars (cats on bonnets): the record layout of the traffic system, imported defensively
    let parkedFmt = null;
    let bodies = null;
    try {
      const [pk, cat] = await Promise.all([import('./traffic/parked.js'), import('./vehicles/catalog.js')]);
      parkedFmt = { REC: pk.REC, P: pk.P };
      bodies = cat.BODY;
    } catch (err) {
      parkedFmt = null;
    }
    const bonnet = (type) => {
      const b = bodies && bodies[type | 0];
      if (!b || !b.top || b.cls !== 'car') return null;
      // the middle of the bonnet: between the nose and the foot of the windscreen
      const top = b.top;
      let ws = top.length - 1;
      for (let k = 1; k < top.length; k++) if (top[k][1] > top[k - 1][1] + 0.12) {
        ws = k - 1;
        break;
      }
      const u = top[ws][0] * 0.62;
      let y = top[0][1];
      for (let k = 1; k < top.length; k++) {
        if (top[k][0] >= u) {
          const f = (u - top[k - 1][0]) / (top[k][0] - top[k - 1][0] || 1);
          y = top[k - 1][1] + (top[k][1] - top[k - 1][1]) * f;
          break;
        }
      }
      return { u, y, L: b.L };
    };

    const W = {
      ground: (x, z, yRef) => (ctx.world.ground ? ctx.world.ground.heightAt(x, z, yRef) : city.curbHeight),
      water: (x, z) => {
        const w = ctx.world.water;
        if (w && typeof w.isWater === 'function') return !!w.isWater(x, z);
        return ctx.world.ground ? !!ctx.world.ground.surfaceAt(x, z).water : false;
      },
      waterY: (x, z) => {
        const w = ctx.world.water;
        return w && typeof w.heightAt === 'function' ? w.heightAt(x, z) : city.waterLevel;
      },
      blocked: (x, z, r, y) => {
        const c = ctx.world.collision;
        if (!c || typeof c.blocked !== 'function') return false;
        try {
          return !!c.blocked(x, z, r, y, 0.3);
        } catch (err) {
          return false;
        }
      },
      inView: (x, y, z, r) => {
        _sphere.center.set(x, y, z);
        _sphere.radius = r;
        return _frustum.intersectsSphere(_sphere);
      },
      sound: (name, x, y, z, gain) => {
        const A = ctx.audio;
        if (!A || typeof A.playAt !== 'function' || this._soundBudget <= 0) return;
        const cam = ctx.camera.position;
        if ((x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2 > HEAR * HEAR) return;
        this._soundBudget--;
        try {
          if (name === 'cat.fight') {
            // a fight: a recipe of its own if the library has one, else low drawn-out yowls answering each other
            if (typeof A.has === 'function' && A.has('animals.cat_fight')) A.playAt('animals.cat_fight', { x, y, z }, { gain });
            else {
              A.playAt('cat.meow', { x, y, z }, { gain, rate: 0.62 });
              A.playAt('cat.meow', { x: x + 0.6, y, z: z + 0.4 }, { gain: gain * 0.9, rate: 0.55, delay: 0.9 });
              A.playAt('cat.meow', { x, y, z }, { gain: gain * 1.1, rate: 0.7, delay: 2.1 });
            }
          } else {
            A.playAt(name, { x, y, z }, { gain });
            // the scurry of a rat in the litter, if the library has a sound for it
            if (name === 'rat.squeak' && typeof A.has === 'function' && A.has('animals.rustle')) A.playAt('animals.rustle', { x, y, z }, { gain: gain * 0.8 });
          }
        } catch (err) {
          /* a sound that cannot play is not worth a broken frame */
        }
      },
      cars: (x, z, r, out) => {
        const Tr = ctx.world.traffic;
        const rows = Tr && Tr.parked && Tr.parked.edges;
        if (!rows || !parkedFmt || typeof rows.values !== 'function') return 0;
        const { REC, P } = parkedFmt;
        let n = 0;
        for (const e of rows.values()) {
          if (!e || !e.recs || (e.x - x) ** 2 + (e.z - z) ** 2 > (r + (e.r || 0)) ** 2) continue;
          for (let k = 0; k < e.n && n < out.length; k++) {
            const o = k * REC;
            const cx = e.recs[o + P.X];
            const cz = e.recs[o + P.Z];
            if ((cx - x) ** 2 + (cz - z) ** 2 > r * r) continue;
            const b = bonnet(e.recs[o + P.TYPE]);
            if (!b) continue;
            const yaw = e.recs[o + P.YAW];
            const hx = -Math.sin(yaw);
            const hz = -Math.cos(yaw);
            const along = b.L / 2 - b.u;
            const q = out[n++];
            q.x = cx + hx * along;
            q.z = cz + hz * along;
            q.y = e.recs[o + P.Y] + b.y;
            q.yaw = Math.atan2(hx, -hz);
          }
        }
        return n;
      },
      birds: (x, z, r) => {
        const B = ctx.world.birds;
        const act = B && B.flocks && B.flocks.active;
        if (!act || typeof act[Symbol.iterator] !== 'function') return null;
        let best = null;
        let bd = r * r;
        for (const g of act) {
          if (!g || g.flying) continue;
          const d = (g.x - x) ** 2 + (g.z - z) ** 2;
          if (d < bd) {
            bd = d;
            best = g;
          }
        }
        return best;
      },
      flush: (x, z, r) => {
        const B = ctx.world.birds;
        if (!B || typeof B.flushAt !== 'function') return;
        if (this._flushT > 0) return;
        this._flushT = 1;
        try {
          B.flushAt(x, z, r);
        } catch (err) {
          /* ignore */
        }
      },
      get props() {
        return !!ctx.world.props;
      },
    };
    this._soundBudget = 2;
    this._flushT = 0;
    this._ctx = ctx;

    sim = new AnimalSim(W, {
      caps: { rat: 12, cat: 10 },
      places: theCity().animals,
      toWorld: (lat, lon) => city.toWorld(lat, lon),
      waterLevel: city.waterLevel,
    });
    this._W = W;

    // ---- sites of the tiles at near level, computed in a worker (with the facade plan for the sills)
    const pending = new Map();
    const request = (tile) => {
      if (!tile || !tile.bytes || pending.has(tile.key)) return;
      const ac = new AbortController();
      pending.set(tile.key, ac);
      const bytes = tile.bytes.slice();
      ctx.workers
        .call('animals.sites', { bytes, tileSize: T, style: city.style, facade: true }, { transfer: [bytes.buffer], priority: -1, signal: ac.signal })
        .then((res) => {
          if (pending.get(tile.key) !== ac) return;
          pending.delete(tile.key);
          if (!sim || !res || !res.yards) return;
          const [i, j] = tile.key.split('_').map(Number);
          sim.addTile(tile.key, res, { x0: i * T, x1: (i + 1) * T, z0: -(j + 1) * T, z1: -j * T });
          this._layoutContainers(tile.key, res.bins);
          this._holeT = 0;
        })
        .catch((err) => {
          if (pending.get(tile.key) === ac) pending.delete(tile.key);
          if (err && err.name !== 'AbortError') console.warn('[animals] sites', tile.key, err);
        });
    };
    const drop = (key) => {
      const ac = pending.get(key);
      if (ac) {
        ac.abort();
        pending.delete(key);
      }
      if (sim) sim.removeTile(key);
      this._containers.delete(key);
      this._holeT = 0;
    };
    const tiles = ctx.world.tiles;
    offs.push(ctx.events.on('tile:loaded', (e) => e.lod === 'near' && request(e.tile)));
    offs.push(ctx.events.on('tile:unloaded', (e) => e.lod === 'near' && e.nextLod !== 'near' && drop(e.key)));
    if (tiles && typeof tiles.forEach === 'function') tiles.forEach((t) => t.lod === 'near' && request(t));

    // ---- settings
    const apply = () => {
      const s = ctx.settings;
      sim.density.rat = s.get('animals.ratDensity');
      sim.density.cat = s.get('animals.catDensity');
      this._drawRat = s.get('animals.ratDistance');
      this._drawCat = s.get('animals.catDistance');
      // simulated a little beyond the draw distance so nobody appears at its edge (life.md §13: 60 m)
      sim.radius.rat = Math.min(60, this._drawRat + 10);
      sim.radius.cat = Math.min(70, this._drawCat + 10);
      sim.drawCat = this._drawCat;
    };
    apply();
    for (const k of ['animals.ratDensity', 'animals.catDensity', 'animals.ratDistance', 'animals.catDistance']) offs.push(ctx.settings.onChange(k, apply));

    const catModel = animalModel('cat');
    const ratModel = animalModel('rat');
    this._eyeRest = { cat: [catModel.R.neck, catModel.eye], rat: [ratModel.R.neck, ratModel.eye] };
    this._env = { day: 172, hour: 12, sunAlt: 30, rain: 0, snow: 0, temp: 10, night: 0, wet: 0 };
    this._player = { x: 0, y: 0, z: 0, vx: 0, vz: 0, flying: false };

    ctx.world.animals = {
      COAT,
      CAT_COATS,
      RAT_LOOKS,
      CST,
      RST,
      SEAT,
      lineup: (items) => lineup.set(items),
      rats: () => (sim ? [...sim.rats.values()] : []),
      cats: () => (sim ? [...sim.cats.values()] : []),
      sim: () => sim,
      /** Container spots of the yards near a point: `[{x, z, yaw}]` (for a props system that draws the bins). */
      bins: (x, z, r = 50) => {
        const out = [];
        if (!sim) return out;
        for (const t of sim.tiles.values()) {
          const b = t.sites.bins;
          for (let k = 0; k < b.length; k += SITE.BIN) if (b[k + 4] > 0 && (b[k] - x) ** 2 + (b[k + 1] - z) ** 2 < r * r) out.push({ x: b[k], z: b[k + 1], yaw: b[k + 2] });
        }
        return out;
      },
      stats: () => ({
        ...(sim ? sim.counts : {}),
        tiles: sim ? sim.tiles.size : 0,
        ...renderer.stats(),
        ms: Math.round(this._ms * 1000) / 1000,
      }),
    };
  },

  update(dt, ctx) {
    const t0 = performance.now();
    const env = ctx.env;
    const cam = ctx.camera;
    // the camera's matrices are refreshed by the render; a frame stepped without one must not cull with stale ones
    cam.updateMatrixWorld();
    _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_m);
    this._flushT -= dt;
    this._soundBudget = Math.min(2, this._soundBudget + dt * 2);

    // the clock and the weather
    const e = this._env;
    e.day = env.dayOfYear;
    e.hour = env.time;
    e.sunAlt = (env.sunAltitude * 180) / Math.PI;
    e.rain = env.rain || 0;
    e.snow = env.snow || 0;
    e.night = env.night || 0;
    e.wet = env.wetness || 0;
    const weather = ctx.world.weather;
    e.temp = weather && Number.isFinite(weather.temperature) ? weather.temperature : Number.isFinite(env.temperature) ? env.temperature : 10;

    // the player (feet)
    const p = ctx.player;
    const pl = this._player;
    if (p && p.position) {
      pl.x = p.position.x;
      pl.y = p.position.y;
      pl.z = p.position.z;
      pl.vx = p.velocity ? p.velocity.x : 0;
      pl.vz = p.velocity ? p.velocity.z : 0;
      pl.flying = p.mode === 'fly' && !p.grounded;
    } else {
      pl.x = cam.position.x;
      pl.y = cam.position.y - 1.7;
      pl.z = cam.position.z;
    }
    sim.update(dt, e, pl);

    // ---- draw
    renderer.begin();
    const cx = cam.position.x;
    const cy = cam.position.y;
    const cz = cam.position.z;
    const night = e.night;
    const dr = this._drawRat;
    const dc = this._drawCat;
    const decal = renderer.decal;
    for (const r of sim.rats.values()) {
      const d = Math.hypot(r.x - cx, r.y - cy, r.z - cz);
      if (d > dr || !this._W.inView(r.x, r.y + 0.05, r.z, 0.3)) continue;
      const b = renderer.animals.rat;
      const o = renderer.take(b);
      if (o < 0) break;
      const y = r.inWater ? r.y - 0.045 * r.scale : r.y;
      r.poser.write(b.array, o, r.x, y, r.z, r.yaw, r.look, r.scale);
      if (!r.inWater) this._shadow(r.x, r.y, r.z, r.yaw, 0.25 * r.scale, 0.45);
      if (night > 0.3 && d < 25) this._glints(b.array, o, 'rat', d, night * 0.35, 0.95, 0.32, 0.22);
    }
    for (const c of sim.cats.values()) {
      const d = Math.hypot(c.x - cx, c.y - cy, c.z - cz);
      if (d > dc || !this._W.inView(c.x, c.y + 0.15, c.z, 0.45)) continue;
      const b = renderer.animals.cat;
      const o = renderer.take(b);
      if (o < 0) break;
      c.poser.write(b.array, o, c.x, c.y, c.z, c.yaw, c.coat, c.scale);
      // a cat on a sill or a bonnet lets its tail hang over the outer edge
      if (c.perched && c.state !== CST.STATUE && c.state !== CST.JUMP) {
        const s = c.seat;
        const side = s.nx !== undefined && Math.cos(c.yaw) * s.nx + Math.sin(c.yaw) * s.nz < 0 ? -1 : 1;
        const a = b.array;
        a[o + 24] = -0.15;
        a[o + 25] = -1.3;
        a[o + 26] = 1.8 * side;
        a[o + 27] = 0.05;
        a[o + 34] = -1;
      }
      this._shadow(c.x, c.y, c.z, c.yaw, 0.46 * c.scale, c.perched ? 0.35 : 0.5);
      if (night > 0.25 && c.state !== CST.STATUE) this._glints(b.array, o, 'cat', d, night, 0.7, 0.95, 0.42);
    }
    // holes: refreshed every half second, the nearest first
    this._holeT -= dt;
    if (this._holeT <= 0) {
      this._holeT = 0.5;
      const n = sim.holesNear(cx, cz, 32, _holes, _holes.length);
      this._holeList.length = 0;
      for (let k = 0; k < n; k++) {
        const h = _holes[k];
        // vents sit on the plinth above the ground at the wall; drains are at a fixed height above the water
        h.wy = h.ground ? this._W.ground(h.x + h.nx * 0.4, h.z + h.nz * 0.4) + h.y : h.y;
        this._holeList.push(h);
      }
      this._holeList.sort(byD2);
    }
    for (const h of this._holeList) {
      const o = renderer.take(decal);
      if (o < 0) break;
      const a = decal.array;
      if (h.kind === HOLE.BURROW) {
        a[o] = h.x;
        a[o + 1] = h.y + 0.004;
        a[o + 2] = h.z;
        a[o + 3] = h.size;
        a[o + 4] = h.size * 0.8;
        a[o + 5] = Math.atan2(h.nx, -h.nz);
        a[o + 6] = 0.92;
        a[o + 7] = DECAL.SHADOW;
        continue;
      }
      a[o] = h.x;
      a[o + 1] = h.wy;
      a[o + 2] = h.z;
      a[o + 3] = h.kind === HOLE.VENT ? h.size : h.size * 0.9;
      a[o + 4] = h.kind === HOLE.VENT ? h.size * 0.55 : h.size * 1.6;
      // bearing of the outward normal: the decal's "right" is (cos b, sin b) with normal (sin b, -cos b)
      a[o + 5] = Math.atan2(h.nx, -h.nz);
      a[o + 6] = 1;
      a[o + 7] = h.kind === HOLE.VENT ? DECAL.VENT : DECAL.DRAIN;
    }
    this._drawContainers(cx, cz, Math.max(60, dc + 20));
    lineup.write(renderer, dt);
    renderer.commit();
    this._ms += (performance.now() - t0 - this._ms) * 0.05;
  },

  /**
   * Rows of wheeled containers at the yard container spots of a tile (bins.js `layoutBins`), kept per tile. Only
   * the footprint clear of walls and water is used.
   */
  _layoutContainers(key, bins) {
    const W = this._W;
    if (!W || !bins || !bins.length) return;
    const out = [];
    const free = (x, z) => !W.water(x, z) && !W.blocked(x, z, 0.5, W.ground(x, z) + 0.3);
    for (let k = 0; k < bins.length; k += SITE.BIN) if (bins[k + 4] > 0) layoutBins(bins[k], bins[k + 1], bins[k + 2], free, W.ground, out);
    this._containers.set(key, Float32Array.from(out));
  },

  /** The containers near the camera into their bucket, while no props system draws the yard furniture. */
  _drawContainers(cx, cz, range) {
    const ctx = this._ctx;
    const props = ctx && ctx.world.props;
    if (props && props.drawsBins) return;
    const B = renderer.bins;
    const r2 = range * range;
    for (const rec of this._containers.values()) {
      for (let k = 0; k < rec.length; k += BIN_LAYOUT_STRIDE) {
        const x = rec[k];
        const z = rec[k + 2];
        if ((x - cx) ** 2 + (z - cz) ** 2 > r2) continue;
        if (!this._W.inView(x, rec[k + 1] + 0.65, z, 1)) continue;
        const o = renderer.take(B);
        if (o < 0) return;
        const a = B.array;
        a[o] = x;
        a[o + 1] = rec[k + 1];
        a[o + 2] = z;
        a[o + 3] = rec[k + 3];
        a[o + 4] = rec[k + 4];
        a[o + 5] = (k / BIN_LAYOUT_STRIDE) * 0.37 + x * 0.013;
        a[o + 6] = 0;
        a[o + 7] = 0;
      }
    }
  },

  /** Soft dark ellipse under an animal. */
  _shadow(x, y, z, yaw, L, opacity) {
    const decal = renderer.decal;
    const o = renderer.take(decal);
    if (o < 0) return;
    const a = decal.array;
    a[o] = x;
    a[o + 1] = y + 0.003;
    a[o + 2] = z;
    a[o + 3] = L * 0.3;
    a[o + 4] = L * 0.6;
    a[o + 5] = yaw;
    a[o + 6] = opacity;
    a[o + 7] = DECAL.SHADOW;
  },

  /**
   * Eyeshine: the eyes catch the light when the animal looks towards the camera (the light that makes it, a
   * street lamp or a torch, is near the viewer). Brighter the more directly it looks and the darker it is.
   */
  _glints(arr, o, kind, d, strength, r, g, b) {
    const [rest, eye] = this._eyeRest[kind];
    const dir = eyesWorld(arr, o, rest, eye, _eyeR, _eyeL, _dir);
    const ctx = this._ctx;
    const cam = ctx ? ctx.camera.position : null;
    if (!cam) return;
    const vx = cam.x - _eyeR.x;
    const vz = cam.z - _eyeR.z;
    const vl = Math.hypot(vx, vz) || 1;
    const facing = (dir.x * vx + dir.z * vz) / vl;
    if (facing < 0.55) return;
    const k = Math.min(1, (facing - 0.55) / 0.3) * strength * Math.min(1, (40 - d) / 15);
    if (k <= 0.02) return;
    const G = renderer.glint;
    for (let e = 0; e < 2; e++) {
      const eyeP = e ? _eyeL : _eyeR;
      const q = renderer.take(G);
      if (q < 0) return;
      const a = G.array;
      a[q] = eyeP.x;
      a[q + 1] = eyeP.y;
      a[q + 2] = eyeP.z;
      a[q + 3] = kind === 'cat' ? 0.007 : 0.003;
      a[q + 4] = r;
      a[q + 5] = g;
      a[q + 6] = b;
      a[q + 7] = k * (kind === 'cat' ? 2.2 : 1.2);
    }
  },

  dispose() {
    for (const off of offs) off();
    offs = [];
    if (renderer) renderer.dispose();
    renderer = null;
    lineup = null;
    sim = null;
  },
};
