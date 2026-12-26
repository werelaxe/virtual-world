import { describe, it, expect, vi } from 'vitest';
import { Scene, HemisphereLight } from 'three';
import { Env } from '../src/core/env.js';
import { Settings } from '../src/core/settings.js';
import city from '../src/cities/spb/salute.js';
import { writeShow, showAt, burnsAt, flashOf, travel, KIND, KINDS, COLOURS } from '../src/world/fireworks/show.js';
import { SHELLS, STARS } from '../src/world/fireworks/batch.js';
import { FireworksSound } from '../src/world/fireworks/sound.js';
import { weekdayOf } from '../src/sim/people/demand.js';
import { AT, COLS, H, planar } from '../src/cities/spb/landmarks/rostral-columns/plan.js';

describe('the programme of a show', () => {
  for (const show of city.shows) {
    const { shells, volleys } = writeShow(show, city.spread);
    it(`${show.id}: ten minutes of shells that open 150-250 m up, no more at once than can be drawn`, () => {
      expect(shells.length).toBeGreaterThan(250);
      expect(shells.length).toBeLessThan(900);
      const end = show.minutes * 60;
      let last = -1;
      for (const s of shells) {
        expect(s.t).toBeGreaterThanOrEqual(last);
        last = s.t;
        expect(s.t + s.rise + s.life).toBeLessThan(end + 9);
        if (s.kind !== KIND.MINE) {
          expect(s.h).toBeGreaterThanOrEqual(150);
          expect(s.h).toBeLessThanOrEqual(250);
        }
        expect(Math.abs(s.x)).toBeLessThan(city.spread * 1.4);
        expect(COLOURS[s.a] && COLOURS[s.b]).toBeTruthy();
        expect(KINDS[s.kind]).toBeTruthy();
      }
      // how many are in the air at any second
      let most = 0;
      let dark = 0;
      let run = 0;
      for (let t = 6; t < end; t += 0.25) {
        const n = shells.filter((s) => t >= s.t && t <= s.t + s.rise + s.life).length;
        most = Math.max(most, n);
        const light = shells.some((s) => t >= s.t + s.rise && t <= s.t + s.rise + s.life);
        run = light ? 0 : run + 0.25;
        dark = Math.max(dark, run);
      }
      expect(most).toBeLessThanOrEqual(SHELLS);
      expect(dark).toBeLessThan(show.guns ? 13 : 5);
    });
    it(`${show.id}: is always the same, and shows willows, palms and crossettes`, () => {
      expect(writeShow(show, city.spread).shells).toEqual(shells);
      const kinds = new Set(shells.map((s) => s.kind));
      for (const k of [KIND.PEONY, KIND.WILLOW, KIND.PALM, KIND.CROSSETTE]) expect(kinds.has(k)).toBe(true);
      expect(volleys.length).toBe(show.guns ? 30 : 0);
    });
  }
  it('stars come to rest at their radius and sink', () => {
    const a = travel(60, 2, 0.5);
    const b = travel(60, 2, 3);
    expect(a.out).toBeGreaterThan(30);
    expect(b.out).toBeGreaterThan(59);
    expect(b.out).toBeLessThan(60);
    expect(b.fall).toBeGreaterThan(a.fall);
    expect(b.fall).toBeLessThan(16);
  });
  it('a burst is brightest at once and dark when it has burnt', () => {
    const s = { kind: KIND.PEONY, life: 2.5 };
    expect(flashOf(s, -0.1)).toBe(0);
    expect(flashOf(s, 0)).toBeGreaterThan(1);
    expect(flashOf(s, 1)).toBeGreaterThan(flashOf(s, 2));
    expect(flashOf(s, 2.6)).toBe(0);
  });
  it('stars of a crossette come in fours', () => expect(STARS % 4).toBe(0));
});

describe('the calendar', () => {
  it('knows which show is on, coming or over', () => {
    expect(showAt(city.shows, 1, 0.1)).toMatchObject({ show: { id: 'new-year' } });
    expect(showAt(city.shows, 1, 0.1).since).toBeCloseTo(60, 3);
    // on New Year's Eve it is ahead, over the end of the year
    const eve = showAt(city.shows, 365, 23 + 50 / 60);
    expect(eve.show.id).toBe('new-year');
    expect(eve.since).toBeCloseTo(-900, 3);
    expect(showAt(city.shows, 27, 21.01).show.id).toBe('siege');
    expect(showAt(city.shows, 129, 22.1).show.id).toBe('victory');
    expect(showAt(city.shows, 200, 22)).toBeNull();
    expect(showAt(city.shows, 1, 12)).toBeNull();
  });
  it('Navy Day is the last Sunday of July', () => {
    const navy = city.shows.find((s) => s.id === 'navy');
    expect(weekdayOf(navy.day)).toBe(6);
    expect(navy.day).toBeGreaterThan(205);
    expect(navy.day).toBeLessThanOrEqual(212);
  });
  it('the torches stand on the Rostral Columns and burn at the hours the city named', () => {
    ['north', 'south'].forEach((k, i) => {
      const p = planar(COLS[k].x, COLS[k].z);
      expect(Math.hypot(p.e - city.torches.at[i].e, p.n - city.torches.at[i].n)).toBeLessThan(0.1);
      expect(city.torches.at[i].y - 0.15 - H.bowl).toBeCloseTo(0.65, 1);
    });
    expect(AT).toBeTruthy();
    expect(burnsAt(city.torches.burn, 365, 23.95)).toBe(true);
    expect(burnsAt(city.torches.burn, 1, 0.2)).toBe(true);
    expect(burnsAt(city.torches.burn, 1, 0.5)).toBe(false);
    expect(burnsAt(city.torches.burn, 100, 22)).toBe(false);
  });
});

describe('the sound', () => {
  const make = (space) => {
    const played = [];
    const audio = { ambience: { space, place: { neva: false, water: 500 } }, playAt: (name, pos, o) => played.push([name, o]) };
    return { played, S: new FireworksSound({ audio }) };
  };
  const shell = { kind: KIND.BROCADE, R: 80, life: 4, seed: 0.5 };
  it('comes later than the light, and at most three bursts at once', () => {
    const { played, S } = make('open');
    for (let i = 0; i < 6; i++) S.burst(shell, { x: 0, y: 200, z: 0 }, 5);
    expect(played.filter((p) => p[0] === 'salute.burst')).toHaveLength(3);
    expect(played.every((p) => p[1].travel)).toBe(true);
    expect(played.some((p) => p[0] === 'salute.crackle' && p[1].delay > 1)).toBe(true);
    S.burst(shell, { x: 0, y: 200, z: 0 }, 5.2);
    expect(S.played.burst).toBe(4);
  });
  it('only thumps in a yard', () => {
    const { played, S } = make('yard');
    S.lift({ x: 0, y: 0, z: 0 }, 1);
    S.burst(shell, { x: 0, y: 200, z: 0 }, 5);
    expect(played.map((p) => p[0])).toEqual(['salute.burst.street']);
  });
  it('keeps still without an audio system', () => {
    const S = new FireworksSound({});
    S.burst(shell, { x: 0, y: 200, z: 0 }, 5);
    S.gun({ x: 0, y: 0, z: 0 });
    expect(S.played.burst).toBe(0);
  });
});

describe('the system', () => {
  const rig = async ({ day, time, scale = 1, locked = false, cam = { x: -110, y: 2, z: -285 }, preset = {} }) => {
    vi.resetModules();
    const sys = (await import('../src/world/fireworks.js')).default;
    const env = new Env({ lat: 59.93903, lon: 30.31577, timezoneOffsetHours: 3 });
    env.dayOfYear = day;
    env.setTime(time);
    env.timeScale = scale;
    env.clockLocked = locked;
    const settings = new Settings({ storage: null });
    const scene = new Scene();
    const side = new HemisphereLight(0, 0, 3);
    side.name = 'sky-side';
    scene.add(side);
    const said = [];
    const heard = [];
    const flushed = [];
    const events = { list: [], emit: (n, d) => events.list.push([n, d.id]), on: () => {}, off: () => {} };
    const ctx = {
      env, settings, scene, events,
      city: { id: 'spb' },
      camera: { position: { ...cam } },
      renderer: { getDrawingBufferSize: (v) => v.set(1280, 720) },
      world: { birds: { flushAt: (...a) => flushed.push(a) } },
      ui: { toast: (t) => said.push(t) },
      audio: { ambience: { space: 'open', place: { neva: true, water: 5 } }, playAt: (n) => heard.push(n) },
    };
    await sys.init(ctx);
    for (const [k, v] of Object.entries(preset)) settings.set(k, v);
    const run = (seconds, dt = 0.05) => {
      for (let t = 0; t < seconds; t += dt) {
        env.advance(dt);
        side.color.setRGB(0.01, 0.01, 0.01); // (lighting does this every frame)
        side.groundColor.setRGB(0, 0, 0);
        side.position.set(0.4, 0.35, 0.2);
        sys.update(dt, ctx);
      }
    };
    return { sys, ctx, env, side, said, heard, flushed, events, run, api: ctx.world.fireworks };
  };

  it('runs a show from the notice to the last smoke, with thirty volleys', async () => {
    const R = await rig({ day: 27, time: 21 - 30 / 3600 });
    R.run(10);
    expect(R.api.active).toBe(false);
    expect(R.api.next).toMatchObject({ id: 'siege', length: 600 });
    expect(R.said).toHaveLength(1);
    expect(R.said[0]).toContain('21:00');
    expect(R.api.torches).toBe(true);
    let most = 0;
    let light = 0;
    for (let k = 0; k < 630; k++) {
      R.run(1, 0.1);
      most = Math.max(most, R.ctx.world.fireworks.stats().shells);
      light = Math.max(light, R.side.color.r);
      expect(Number.isFinite(R.side.color.r + R.side.position.x)).toBe(true);
    }
    expect(R.events.list.map((e) => e[0])).toEqual(['fireworks:start', 'fireworks:end']);
    expect(R.heard.filter((n) => n === 'cannon')).toHaveLength(30);
    expect(R.heard.filter((n) => n === 'salute.burst').length).toBeGreaterThan(150);
    expect(most).toBeGreaterThan(5);
    expect(most).toBeLessThanOrEqual(SHELLS);
    expect(light).toBeGreaterThan(0.1);
    expect(R.flushed.length).toBeGreaterThan(5);
    R.run(60, 0.1);
    expect(R.sys.batch.starMesh.visible).toBe(false);
    expect(R.sys.batch.smokeMesh.visible).toBe(false);
    expect(R.said).toHaveLength(1);
    R.sys.dispose();
  });
  it('a still picture is the same at every frame, silent, and shows what is in the air at that second', async () => {
    const R = await rig({ day: 1, time: 5 / 60 + 90 / 3600, locked: true });
    R.run(0.2);
    const a = R.sys.batch.uS.slice(0, 40).map((v) => v.toArray());
    expect(R.api.stats().shells).toBeGreaterThan(4);
    expect(R.sys.batch.smokeMesh.visible).toBe(true);
    R.run(3);
    expect(R.sys.batch.uS.slice(0, 40).map((v) => v.toArray())).toEqual(a);
    expect(R.heard).toHaveLength(0);
    expect(R.said).toHaveLength(0);
    R.sys.dispose();
  });
  it('goes on while the clock stands, and survives a clock that races', async () => {
    const R = await rig({ day: 1, time: 5 / 60 + 60 / 3600, scale: 0 });
    R.run(30);
    expect(R.api.stats().shells).toBeGreaterThan(2);
    expect(R.heard.length).toBeGreaterThan(20);
    const Q = await rig({ day: 1, time: 0, scale: 60 });
    Q.run(12);
    expect(Q.events.list.map((e) => e[0])).toContain('fireworks:start');
    expect(Q.api.stats().shells).toBeLessThanOrEqual(SHELLS);
    R.sys.dispose();
    Q.sys.dispose();
  });
  it('is off by the setting and out of reach', async () => {
    const off = await rig({ day: 1, time: 0.1, preset: { 'fireworks.on': false } });
    off.run(5);
    expect(off.api.active).toBe(false);
    expect(off.sys.batch.starMesh.visible).toBe(false);
    const far = await rig({ day: 1, time: 0.1, cam: { x: 9000, y: 2, z: 0 } });
    far.run(5);
    expect(far.sys.batch.starMesh.visible).toBe(false);
    expect(far.heard).toHaveLength(0);
  });
});
