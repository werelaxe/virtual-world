/**
 * The running service in the page: the simulation (sim.js) plus what needs three.js, the UI or sound —
 * route boards, lights, people stepping on and off at the doors, riding (E to board and to get off, the
 * player attached inside), and the sounds of the vehicles. Created by the `transit` system.
 */
import { Object3D, BufferGeometry, BufferAttribute, Mesh, MeshStandardMaterial, MeshBasicMaterial, Color } from 'three';
import { TransitSim, STATE, WHY } from './sim.js';
import { TLIGHTS } from './render.js';
import { DoorPerson } from './draw.js';
import { MODE_NAMES, boardText, destinationOf, WIRE } from './catalog.js';
import { sectionToWorld } from './trail.js';
import { buildInteriors, seatsOf } from './interior.js';
import { seedFrom, hashFloat, mulberry32 } from '../../core/rng.js';
import { extendMaterial } from '../../core/shader.js';
import { theCity } from '../../cities/index.js';

const _w = new Float64Array(3);
const _w2 = new Float64Array(3);
const _door = { section: 0, door: 0, x: 0, z: 0, dz: 0 };
const _near = [];

/** After so many seconds of standing in a jam the driver opens the doors for whoever asks. */
const STUCK = 20;
const isStuck = (v) => v.halted > (v.why === WHY.LIGHT ? 4 * STUCK : STUCK);
/** A text as a sentence: a full stop after it, unless it ends in one ("ТАЛЛИНСКАЯ УЛ."). */
const sentence = (t) => (/[.!?…]$/.test(t) ? t : `${t}.`);

/** Russian accusative names for "сесть в ...". */
const INTO = { bus: 'автобус', trolleybus: 'троллейбус', tram: 'трамвай' };

/** Exported for the tests; the game gets it from `createService`. */
export class Service {
  constructor(ctx, sys, sim) {
    this.ctx = ctx;
    this.sys = sys;
    this.sim = sim;
    this.riding = null;
    this.anchors = [];
    this.interior = [];
    this._hintAt = 0;
    this._unclaim = null;
    this._snd = new Map();
    this._ticks = new Map();
    this._off = [];
    this._time = 0;
    this._doorP = new Float64Array(3);
    sim.onSpawn = (v) => {
      const r = v.route;
      v.cellKey = `route:${r.id}`;
      v.cell = sys.atlas.acquire(v.cellKey, r.ref, boardText(destinationOf(r)));
    };
    sim.onRemove = (v) => {
      if (v.cellKey) sys.atlas.release(v.cellKey);
      this._stopSound(v);
    };
    // the last look of a walker at the kerb: the bodies of the buses and trams (nav/occupancy.js `bodyNear`)
    const occ = ctx.world && ctx.world.nav && ctx.world.nav.occupancy;
    if (occ && occ.bodyTests) {
      const bodyTest = (x0, z0, x1, z1) => sim.stepInto(x0, z0, x1, z1);
      occ.bodyTests.push(bodyTest);
      this._off.push(() => {
        const i = occ.bodyTests.indexOf(bodyTest);
        if (i >= 0) occ.bodyTests.splice(i, 1);
      });
    }
    const ev = ctx.events;
    if (ev && typeof ev.on === 'function') {
      this._off.push(ev.on('player:teleport', () => sim.refill()));
      this._off.push(
        ev.on('player:detach', () => {
          if (this.riding && !this._leaving) this._endRide();
        }),
      );
    }
  }

  get vehicles() {
    return this.sim.vehicles;
  }

  /* --------------------------------------------------------------------------------------- per frame */

  update(dt, ctx) {
    const sim = this.sim;
    const set = ctx.settings;
    const env = ctx.env || {};
    this._time += dt;
    const pl = ctx.player;
    const pp = pl && pl.position ? pl.position : ctx.camera.position;
    sim.capacity = set.get('transit.max');
    sim.setArea(pp.x, pp.z, set.get('transit.distance'));
    sim.setPlayer(pp.x, pp.y, pp.z, !!pl && pl.mode === 'walk' && !this.riding);
    sim.setClock(typeof env.time === 'number' ? env.time : 13, set.get('transit.frequency'), set.get('transit.max'));
    // the people of the city, where that system runs: a bus or a tram brakes for anybody on the carriageway
    const people = ctx.world && ctx.world.pedestrians;
    sim.walkers = people && people.crowd && people.crowd.key1 ? people.crowd : null;
    const cars = ctx.world.traffic;
    sim.traffic = cars && cars.sim ? cars.sim : null; // a tram stops before a car on its rails
    sim.step(dt);

    // lights
    const night = env.night || 0;
    const rain = env.rain || 0;
    const low = night > 0.12 || rain > 0.3 || !!env.lampsOn;
    const inside = night > 0.08 || (env.uniforms && env.uniforms.uSkyDark && env.uniforms.uSkyDark.value > 0.3);
    for (const v of sim.vehicles) {
      let bits = (low ? TLIGHTS.LOW : 0) | (inside ? TLIGHTS.INTERIOR : 0);
      const braking = v.state === STATE.DWELL || (v.why !== WHY.NONE && v.why !== WHY.CURVE && v.v < 8);
      if (braking) bits |= TLIGHTS.BRAKE;
      if (v.pullTarget > 0 && v.pull < v.pullTarget - 0.05) bits |= TLIGHTS.RIGHT;
      else if (v.state === STATE.DWELL ? v.door === 0 && v.stood > 2 : v.pullTarget === 0 && v.pull > 0.08) bits |= TLIGHTS.LEFT;
      v.lights = bits;
      this._doorPeople(v, dt);
    }
    this._ride(dt);
    this._hints();
    this._sound(dt);
    this._lamps(low);
  }

  /**
   * Headlight pools on the road in front of the two nearest vehicles at night, through `ctx.world.lampLight`
   * when it exists (the contract the traffic system uses: addSource(params) -> handle with set/update/remove).
   */
  _lamps(on) {
    const LL = this.ctx.world && this.ctx.world.lampLight;
    if (this._lampFail || !LL || typeof LL.addSource !== 'function') return;
    if (!this._pools) {
      this._pools = [];
      for (let i = 0; i < 2; i++) {
        this._pools.push({ h: null, p: { x: 0, y: 0, z: 0, dx: 0, dy: -0.12, dz: -1, color: 0xfff0d8, intensity: 0.3, range: 30, angle: 0.6, kind: 'headlight' } });
      }
    }
    try {
      const cam = this.ctx.camera.position;
      _near.length = 0;
      if (on) {
        for (const v of this.sim.vehicles) {
          if (v.hidden || !v.trail || v.trail.head < 0) continue;
          v._d2 = (v.cx - cam.x) ** 2 + (v.cz - cam.z) ** 2;
          if (v._d2 < 100 * 100) _near.push(v);
        }
        _near.sort((a, b) => a._d2 - b._d2);
      }
      for (let i = 0; i < this._pools.length; i++) {
        const s = this._pools[i];
        const v = _near[i];
        if (!v) {
          if (s.h) {
            if (typeof s.h.remove === 'function') s.h.remove();
            else if (typeof LL.removeSource === 'function') LL.removeSource(s.h);
            s.h = null;
          }
          continue;
        }
        const t = v.trail;
        const p = s.p;
        p.x = t.x[t.head] + v.headingX * (v.def.frontRef + 0.3);
        p.y = v.pose.sy[0] + 0.9;
        p.z = t.z[t.head] + v.headingZ * (v.def.frontRef + 0.3);
        p.dx = v.headingX;
        p.dz = v.headingZ;
        if (!s.h) s.h = LL.addSource(p) || null;
        else if (typeof s.h.set === 'function') s.h.set(p);
        else if (typeof s.h.update === 'function') s.h.update(p);
        else if (typeof LL.updateSource === 'function') LL.updateSource(s.h, p);
      }
    } catch (err) {
      this._lampFail = true;
      console.warn('[transit] headlight pools off:', err && err.message);
    }
  }

  /* ------------------------------------------------------------------------------- people at the doors */

  _doorPeople(v, dt) {
    const near = Math.hypot(v.cx - this.ctx.camera.position.x, v.cz - this.ctx.camera.position.z) < this.sys.lodNear + 20;
    const tr = this.sim.transit;
    const ground = this.ctx.world.ground;
    if (v.state === STATE.DWELL && v.door > 0.8 && near && v.stood < v.dwell - 4) {
      v.boardTimer -= dt;
      if (v.boardTimer <= 0) {
        const slot = v.people.find((p) => !p.active);
        const k = v.stopK;
        if (slot && k >= 0) {
          const rnd = mulberry32(((v.key * 977 + Math.floor(this._time * 10)) >>> 0) + 1);
          v.boardTimer = 0.9 + rnd() * 1.4;
          // a door of the vehicle
          const m = v.def;
          const doors = [];
          for (let i = 0; i < m.sections.length; i++) for (const d of m.sections[i].doors || []) doors.push([i, (d[0] + d[1]) / 2 - m.sections[i].L / 2]);
          const [si, dz] = doors[Math.floor(rnd() * doors.length)];
          const yRoad = v.pose.sy[si];
          sectionToWorld(v.pose, si, m.hw - 0.5, 0, dz + (rnd() - 0.5) * 0.4, _w);
          const inX = _w[0];
          const inZ = _w[2];
          const boarding = rnd() < 0.55;
          let ox;
          let oz;
          if (boarding) {
            // from the waiting place (or beside the door)
            const wx = tr.stopPX[k];
            const wz = tr.stopPZ[k];
            sectionToWorld(v.pose, si, m.hw + 2.2 + rnd() * 2, 0, dz + (rnd() - 0.5) * 3, _w2);
            const dw = Math.hypot(wx - _w2[0], wz - _w2[2]);
            ox = dw < 12 ? wx + (rnd() - 0.5) * 3 : _w2[0];
            oz = dw < 12 ? wz + (rnd() - 0.5) * 3 : _w2[2];
          } else {
            sectionToWorld(v.pose, si, m.hw + 2.0 + rnd() * 2.5, 0, dz + (rnd() - 0.5) * 4, _w2);
            ox = _w2[0];
            oz = _w2[2];
          }
          const oy = ground ? ground.heightAt(ox, oz, yRoad + 0.15) : yRoad + 0.15;
          slot.active = true;
          slot.seed = rnd();
          slot.ax = boarding ? ox : inX;
          slot.az = boarding ? oz : inZ;
          slot.ay = boarding ? oy : yRoad + m.floor;
          slot.bx = boarding ? inX : ox;
          slot.bz = boarding ? inZ : oz;
          slot.by = boarding ? yRoad + m.floor : oy;
          slot.t = 0;
          slot.dur = Math.max(1.2, Math.hypot(slot.bx - slot.ax, slot.bz - slot.az) / (1.1 + rnd() * 0.4));
          slot.yaw = Math.atan2(-(slot.bx - slot.ax), -(slot.bz - slot.az));
          slot.stride = 1;
          slot.phase = rnd() * 6;
        }
      }
    }
    for (const p of v.people) {
      if (!p.active) continue;
      p.t += dt;
      const f = Math.min(1, p.t / p.dur);
      p.x = p.ax + (p.bx - p.ax) * f;
      p.z = p.az + (p.bz - p.az) * f;
      // the step up into the vehicle happens at the door
      p.y = p.ay + (p.by - p.ay) * Math.min(1, Math.max(0, (f - 0.6) / 0.2));
      p.phase += dt * 6.5;
      if (f >= 1 || !near) p.active = false;
    }
  }

  /* ------------------------------------------------------------------------------------------ riding */

  /** Board the vehicle whose open door is nearest to the player. @returns {boolean} acted */
  board() {
    const ctx = this.ctx;
    const pl = ctx.player;
    if (this.riding || !pl || typeof pl.attachTo !== 'function') return false;
    const p = pl.position;
    const v = this.sim.openDoorNear(p.x, p.z, 3.2, _door);
    if (!v) return false;
    const m = v.def;
    this.anchors = m.sections.map(() => new Object3D());
    for (const a of this.anchors) ctx.scene.add(a);
    this.riding = v;
    this.sim.ridden = v;
    this.rideSection = _door.section;
    this._placeAnchors();
    pl.attachTo(this.anchors[_door.section], { x: m.hw - 0.85, y: m.floor + 0.02, z: _door.dz + 0.3 }, { turn: true });
    this._buildInterior(v);
    // people inside, standing and sitting
    const rnd = mulberry32((v.key >>> 0) + 17);
    v.inner = [];
    const add = (si, x, y, z, seated, turn) => {
      const p = new DoorPerson();
      p.si = si;
      p.seated = seated;
      p.lx = x;
      p.ly = y - (seated ? 0.42 : 0);
      p.lz = z;
      p.turn = turn;
      p.seed = rnd();
      p.take = rnd(); // (taken when the vehicle is as full as that: crew.js)
      p.active = true;
      v.inner.push(p);
    };
    for (let si = 0; si < m.sections.length; si++) {
      const s = m.sections[si];
      for (const e of seatsOf(v.mi, si)) add(si, e.x, e.y, e.z, true, 0);
      // who stands: at the poles of the aisle, more of them the fuller it is
      const z0 = -s.L / 2 + (s.front === 'cab' ? 0.3 : 0.02) + 1.3;
      for (let z = z0; z < s.L / 2 - 0.8; z += 2 * m.pillar) {
        for (const x of [-0.24, 0.24]) {
          if (rnd() < 0.5) add(si, x, m.floor, z + (x > 0 ? 0.16 : -0.16), false, (x > 0 ? -1 : 1) * (0.6 + 1.6 * rnd()));
        }
      }
    }
    for (const p of v.inner) if (!p.seated) p.take = 0.45 + 0.55 * p.take;
    this._asked = false;
    this._toast(`Вы едете: ${MODE_NAMES[m.mode].short.toLowerCase()} № ${v.route.ref} → ${sentence(boardText(destinationOf(v.route)))} E — выйти на остановке`, 5000);
    return true;
  }

  /** Get off at a stop with the doors open, or wherever the vehicle has stood for a while. @returns {boolean} acted */
  alight() {
    const v = this.riding;
    if (!v) return false;
    if ((v.state !== STATE.DWELL || v.door < 0.6) && !isStuck(v)) {
      this._toast('Двери закрыты — выйти можно на остановке', 2500);
      return true;
    }
    const pl = this.ctx.player;
    // the door nearest to where the player stands
    const p = pl.position;
    const m = v.def;
    let best = Infinity;
    let bx = p.x;
    let bz = p.z;
    for (let i = 0; i < m.sections.length; i++) {
      for (const d of m.sections[i].doors || []) {
        const dz = (d[0] + d[1]) / 2 - m.sections[i].L / 2;
        sectionToWorld(v.pose, i, m.hw + 1.3, 0, dz, _w);
        const dd = Math.hypot(_w[0] - p.x, _w[2] - p.z);
        if (dd < best) {
          best = dd;
          bx = _w[0];
          bz = _w[2];
        }
      }
    }
    this._leaving = true;
    this._endRide();
    const ground = this.ctx.world.ground;
    const y = ground ? ground.heightAt(bx, bz, p.y) : p.y;
    p.set(bx, y + 0.05, bz);
    this._leaving = false;
    this._toast('Вы вышли', 1500);
    return true;
  }

  _endRide() {
    const v = this.riding;
    const pl = this.ctx.player;
    if (pl && pl.attachment && typeof pl.detach === 'function') pl.detach();
    for (const a of this.anchors) if (a.parent) a.parent.remove(a);
    for (const g of this.interior) {
      g.body.geometry.dispose();
      if (g.leaves) g.leaves.geometry.dispose();
      if (g.lamps) g.lamps.geometry.dispose();
    }
    this.interior = [];
    this.anchors = [];
    if (v) v.inner = null;
    this.riding = null;
    this.sim.ridden = null;
  }

  _placeAnchors() {
    const v = this.riding;
    if (!v) return;
    const pose = v.pose;
    for (let i = 0; i < this.anchors.length; i++) {
      const a = this.anchors[i];
      a.position.set(pose.sx[i], pose.sy[i], pose.sz[i]);
      a.rotation.set(pose.pitch[i], pose.yaw[i], 0, 'YXZ');
      a.updateMatrixWorld(true);
    }
  }

  async _buildInterior(v) {
    let data = null;
    try {
      data = await this.ctx.workers.call('transit.interior', { model: v.mi }, { timeout: 20000, priority: 1 });
    } catch (err) {
      data = buildInteriors(v.mi);
    }
    if (this.riding !== v || !data) return;
    if (!this._mat) {
      this._mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
      // the lamps in the ceiling light the saloon as they light the people in it (people/render.js, CABIN)
      this._saloon = { value: 0 };
      extendMaterial(this._mat, {
        id: 'transit-saloon',
        uniforms: { uSaloon: this._saloon },
        fragmentHeader: 'uniform float uSaloon;',
        fragment: { emissivemap_fragment: 'totalEmissiveRadiance += vColor.rgb * uSaloon * vec3(1.0, 0.92, 0.78) * (0.74 + 0.34 * dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));' },
      });
      // the light strips, the route display and the validator screens glow in their own colours
      this._lampMat = new MeshBasicMaterial({ color: new Color(1, 1, 1), vertexColors: true });
    }
    const mk = (part, mat, lampsOnly) => {
      const n = part.pos.length / 3;
      const keep = [];
      for (let t = 0; t < n; t += 3) if (!!part.lamp[t] === lampsOnly) keep.push(t);
      if (!keep.length) return null;
      const pos = new Float32Array(keep.length * 9);
      const nrm = new Float32Array(keep.length * 9);
      const col = new Float32Array(keep.length * 9);
      keep.forEach((t, k) => {
        pos.set(part.pos.subarray(t * 3, t * 3 + 9), k * 9);
        nrm.set(part.nrm.subarray(t * 3, t * 3 + 9), k * 9);
        col.set(part.col.subarray(t * 3, t * 3 + 9), k * 9);
      });
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(pos, 3));
      g.setAttribute('normal', new BufferAttribute(nrm, 3));
      g.setAttribute('color', new BufferAttribute(col, 3));
      const mesh = new Mesh(g, mat);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    };
    data.forEach((sec, i) => {
      const body = mk(sec.body, this._mat, false);
      const lamps = mk(sec.body, this._lampMat, true);
      const leaves = mk(sec.leaves, this._mat, false);
      const a = this.anchors[i];
      if (!a) return;
      for (const o of [body, lamps, leaves]) if (o) a.add(o);
      this.interior.push({ body, lamps, leaves });
    });
  }

  _ride() {
    const v = this.riding;
    if (!v) return;
    const pl = this.ctx.player;
    if (!pl || !pl.attachment) {
      this._endRide();
      return;
    }
    this._placeAnchors();
    // the player and the camera follow the vehicle as it is now, not as it was a frame ago
    if (typeof pl.followAttachment === 'function') pl.followAttachment(0);
    if (typeof pl.syncCamera === 'function') pl.syncCamera();
    const night = this.ctx.env ? this.ctx.env.night || 0 : 0;
    if (this._lampMat) this._lampMat.color.setScalar(0.55 + 0.6 * Math.min(1, night * 2));
    if (this._saloon) this._saloon.value = v.lights & 16 ? 0.3 : 0;
    for (const g of this.interior) if (g.leaves) g.leaves.visible = v.door < 0.35;
    // people inside
    if (v.inner) {
      for (const p of v.inner) {
        if (!p.active) continue;
        sectionToWorld(v.pose, p.si, p.lx, p.ly, p.lz, _w);
        p.x = _w[0];
        p.y = _w[1];
        p.z = _w[2];
        p.yaw = v.pose.yaw[p.si] + p.turn;
      }
    }
    if (v.events & 16) {
      const k = v.stopK;
      if (k >= 0) this._toast(`Остановка «${this.sim.transit.stopNameOf(k)}». E — выйти`, 6000);
    }
    if (v.events & 32) {
      const k = v.stopK;
      if (k >= 0) this._toast(`Следующая остановка — «${this.sim.transit.stopNameOf(k)}»`, 4500);
    }
    // a jam: nobody is kept inside
    if (isStuck(v)) {
      if (!this._asked) this._toast('Стоим в заторе. E — попросить открыть дверь и выйти', 6000);
      this._asked = true;
    } else if (v.v > 1) this._asked = false;
    // the last stop: everybody out before the doors close and the vehicle goes to its loop
    const end = v.state === STATE.END || v.done;
    if (end || (v.state === STATE.DWELL && v.door > 0.9 && v.stood > v.dwell - 4 && this._isLast(v))) {
      v.halted = 5 * STUCK;
      this.alight();
      this._toast(v.def.mode === 'tram' ? 'Конечная. Просьба освободить вагон' : 'Конечная. Просьба освободить салон', 4000);
    }
  }

  /** Does the vehicle stand at the last stop of its run? */
  _isLast(v) {
    const tr = this.sim.transit;
    const r = v.route;
    for (let k = v.stopK + 1; k < r.stop0 + r.stopCount; k++) if (tr.stopRun[k] === v.run && tr.stopAlong[k] > tr.stopAlong[v.stopK]) return false;
    return v.stopK >= 0;
  }

  /* ------------------------------------------------------------------------------------------- hints */

  _toast(text, ms) {
    const ui = this.ctx.ui;
    if (ui && typeof ui.toast === 'function') ui.toast(text, { id: 'transit', ms });
  }

  _hints() {
    const ctx = this.ctx;
    const ui = ctx.ui;
    if (ui && typeof ui.claimInteract === 'function' && !this._unclaim) {
      this._unclaim = ui.claimInteract(() => (this.riding ? this.alight() : this.board()));
    }
    if (this.riding || this._time < this._hintAt) return;
    this._hintAt = this._time + 0.6;
    const pl = ctx.player;
    if (!pl || pl.mode !== 'walk') return;
    const v = this.sim.openDoorNear(pl.position.x, pl.position.z, 3.2, _door);
    if (v) this._toast(`E — сесть в ${INTO[v.def.mode]} № ${v.route.ref} → ${boardText(destinationOf(v.route))}`, 1400);
  }

  /* ------------------------------------------------------------------------------------------- sound */

  _stopSound(v) {
    this._ticks.delete(v); // or every trolleybus ever heard is kept for good
    const h = this._snd.get(v);
    if (h) {
      for (const k of ['main', 'squeal']) {
        try {
          if (h[k]) h[k].stop();
        } catch (err) {
          /* ignore */
        }
      }
      this._snd.delete(v);
    }
  }

  _sound(dt) {
    const A = this.ctx.audio;
    const on = !!this.ctx.settings.get('transit.sound');
    if (!A || typeof A.loopOn !== 'function' || !on) {
      for (const v of [...this._snd.keys()]) this._stopSound(v);
      return;
    }
    try {
      const cam = this.ctx.camera.position;
      _near.length = 0;
      for (const v of this.sim.vehicles) {
        v._d = Math.hypot(v.cx - cam.x, v.cy - cam.y, v.cz - cam.z);
        if (v._d < 160 || v === this.riding) _near.push(v);
      }
      _near.sort((a, b) => a._d - b._d);
      const keep = new Set(_near.slice(0, 6));
      for (const v of [...this._snd.keys()]) if (!keep.has(v)) this._stopSound(v);
      for (const v of keep) {
        let h = this._snd.get(v);
        const mode = v.def.mode;
        // an electric bus whines like a trolleybus where the city says so (Petersburg's few keep the bus sound they had)
        const whine = mode === 'trolleybus' || (v.def.electric && theCity().transit.electricWhine);
        if (!h) {
          const get = () => ({ x: v.cx, y: v.cy - 1, z: v.cz });
          const name = mode === 'tram' ? 'tram.rumble' : whine ? 'trolleybus.whine' : 'bus.diesel';
          h = { main: A.loopOn(name, get, { gain: 0 }), squeal: null, get };
          this._snd.set(v, h);
        }
        const inside = v === this.riding ? 0.6 : 1;
        if (mode === 'tram') {
          if (h.main.set) h.main.set('speed', v.v);
          if (h.main.setGain) h.main.setGain(inside * (0.35 + 0.65 * Math.min(1, v.v / 8)));
          const sq = v.v > 2 && v.vCurve < 6 ? Math.min(1, (6 - v.vCurve) / 3) : 0;
          if (sq > 0.05 && !h.squeal) h.squeal = A.loopOn('tram.squeal', h.get, { gain: 0 });
          if (h.squeal && h.squeal.setGain) h.squeal.setGain(sq * 0.7);
        } else if (whine) {
          if (h.main.setRate) h.main.setRate(1 + Math.min(2, v.v / 6));
          if (h.main.setGain) h.main.setGain(inside * (v.v > 0.2 ? 0.35 + 0.5 * Math.min(1, v.v / 8) : 0.08));
        } else {
          if (h.main.setRate) h.main.setRate(0.55 + Math.min(1, v.v / 11) * 0.7);
          if (h.main.setGain) h.main.setGain(inside * (0.5 + 0.4 * Math.min(1, v.v / 8)));
        }
        // trolley shoes passing the hangers
        if (mode === 'trolleybus' && v.tip[3] > 0.5 && v._d < 70) {
          const t = (this._ticks.get(v) || 0) + v.v * dt;
          if (t > 27) {
            A.playAt('trolley.tick', { x: v.tip[0], y: v.tip[1], z: v.tip[2] }, { gain: 0.8 });
            this._ticks.set(v, 0);
          } else this._ticks.set(v, t);
        }
      }
      // one-shots of this frame
      for (const v of this.sim.vehicles) {
        if (!v.events || v._d > 120) continue;
        const pos = { x: v.cx, y: v.cy - 0.5, z: v.cz };
        if (v.events & 3) A.playAt('bus.doors', pos, { gain: 0.9 });
        if (v.events & 8 && v.def.mode !== 'tram') A.playAt('bus.brake', pos, { gain: 0.7 });
        if (v.events & 4) A.playAt('tram.bell', pos, { gain: 1 });
      }
    } catch (err) {
      console.warn('[transit] sound off:', err && err.message);
      this.ctx.settings.set && this.ctx.settings.set('transit.sound', false);
    }
  }

  /* ----------------------------------------------------------------------------------------- queries */

  /**
   * Where the pair of contact wires of a trolleybus line runs over directed street edge `de`, `s` metres
   * along it: over the centre of the kerb lane, `WIRE.height` above the roadway, the two wires
   * `WIRE.tipSpacing` apart across it. `out` gets x, y, z, hx, hz.
   */
  wireLine(de, s, out = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 }) {
    const g = this.sim.streets;
    if (!g || de < 0) return null;
    const lane = Math.max(0, g.deLanes[de] - 1);
    g.sample(de, s, g.laneOffset(de, lane), out, 1);
    out.y += WIRE.height;
    return out;
  }

  stats() {
    const st = { byMode: { bus: 0, trolleybus: 0, tram: 0 }, dwelling: 0, riding: !!this.riding, ...this.sim.stats };
    for (const v of this.sim.vehicles) {
      st.byMode[v.def.mode]++;
      if (v.state === STATE.DWELL) st.dwelling++;
    }
    return st;
  }

  clear() {
    if (this.riding) this._endRide();
    this.sim.clear();
  }

  dispose() {
    this.clear();
    for (const v of [...this._snd.keys()]) this._stopSound(v);
    if (this._pools) this._lamps(false);
    for (const off of this._off) if (typeof off === 'function') off();
    if (this._unclaim) this._unclaim();
    if (this._mat) this._mat.dispose();
    if (this._lampMat) this._lampMat.dispose();
  }
}

/**
 * @param {import('../../core/engine.js').Ctx} ctx
 * @param {Object} sys the transit system state (atlas, lodNear, inView)
 * @returns {Promise<Service|null>}
 */
export async function createService(ctx, sys) {
  const nav = ctx.world.nav;
  if (!nav || nav.empty || !nav.transit || !nav.transit.routes || !nav.transit.routes.length) return null;
  const sim = new TransitSim(nav, {
    seed: seedFrom('transit', (ctx.city && ctx.city.id) || 'city'),
    isVisible: (x, y, z, r) => (sys.inView ? sys.inView(x, y, z, r) : true),
  });
  void hashFloat;
  return new Service(ctx, sys, sim);
}
