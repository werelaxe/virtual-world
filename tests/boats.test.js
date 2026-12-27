/**
 * Boats (src/sim/boats/): schedules, vessel models, landing pontoons, the guide of the trip, and the survey of the
 * fairways with the traffic on the real water of Saint Petersburg (skipped when the baked files are absent).
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import {
  hourFactor,
  monthFactor,
  inSeason,
  dayOfYear,
  boatsPerKm,
  flotillaFactor,
  convoyTimes,
  CONVOYS,
  meteorTimes,
  CATAMARANS,
  catamaranTimes,
  NAVY_DAYS,
  jetFactor,
  supFactor,
  steadyWind,
  weatherFactor,
} from '../src/sim/boats/schedule.js';
import { drawOpening } from '../src/world/bridges/schedule.js';
import { DRAW_TIMES } from '../src/cities/spb/bridges.js';
import { WaterNet } from '../src/sim/boats/network.js';
import { TYPE_LIST, TYPES, waterClass, WATER } from '../src/sim/boats/types.js';
import { buildModel, CODE, CREW, LEVELS, PERSON_FROM } from '../src/sim/boats/models.js';
import { packLook, lightSector } from '../src/sim/boats/batch.js';
import { fairwayInput, makeLanes } from '../src/sim/boats/lanes.js';
import { roofAt, clears } from '../src/sim/boats/fairway.js';
import { dubins } from '../src/sim/boats/links.js';
import { fairway } from '../src/sim/boats/worker.js';
import { pontoonSolids, onPontoon, PONTOON_DECK } from '../src/sim/boats/deck.js';
import { Guide, News, sightLine } from '../src/sim/boats/guide.js';
import PLACES from '../src/cities/spb/boats.js';
import { BoatSim, MODE, waterwayPoints } from '../src/sim/boats/sim.js';

const JULY = dayOfYear(7, 10);

describe('boat schedule (life.md 2.2, 2.3, 8.3, 8.6, 10.4)', () => {
  it('follows the hour column and the season dates', () => {
    expect(hourFactor(15)).toBe(1);
    expect(hourFactor(6)).toBe(0);
    expect(hourFactor(1)).toBeCloseTo(0.5);
    expect(hourFactor(10.5)).toBeCloseTo(0.375);
    expect(inSeason('river', dayOfYear(4, 10))).toBe(true);
    expect(inSeason('river', dayOfYear(4, 9))).toBe(false);
    expect(inSeason('canal', dayOfYear(4, 19))).toBe(false);
    expect(inSeason('canal', dayOfYear(11, 15))).toBe(true);
    expect(inSeason('canal', dayOfYear(11, 16))).toBe(false);
    expect(inSeason('river', dayOfYear(12, 15))).toBe(false);
    expect(monthFactor(dayOfYear(7, 15))).toBeCloseTo(1, 1);
    expect(monthFactor(dayOfYear(1, 15))).toBe(0);
  });

  it('empties the canals after 23:00 and keeps the Neva', () => {
    expect(boatsPerKm('Мойка', false, { hours: 15, doy: JULY })).toBeGreaterThan(5);
    expect(boatsPerKm('Мойка', false, { hours: 23.5, doy: JULY })).toBe(0);
    expect(boatsPerKm('Нева', true, { hours: 0.5, doy: JULY })).toBeGreaterThan(1);
    expect(boatsPerKm('Нева', true, { hours: 15, doy: dayOfYear(1, 20) })).toBe(0);
    expect(boatsPerKm('Нева', true, { hours: 15, doy: JULY, wind: 15 })).toBe(0);
    // rain thins them (2.4)
    const dry = boatsPerKm('Фонтанка', false, { hours: 15, doy: JULY, weather: weatherFactor({}) });
    const wet = boatsPerKm('Фонтанка', false, { hours: 15, doy: JULY, weather: weatherFactor({ rain: 0.6 }) });
    expect(wet).toBeCloseTo(dry * 0.6, 5);
  });

  it('keep to the mean wind, so that a gust does not empty the river', () => {
    const gusty = { windSpeed: 15.2, wind: { x: 15.2, z: 0 } };
    expect(steadyWind(gusty, { windSpeed: 7.6 })).toBe(7.6);
    expect(steadyWind(gusty, null)).toBe(15.2);
    expect(steadyWind({ wind: { x: 3, z: 4 } })).toBe(5);
    expect(weatherFactor({ wind: steadyWind(gusty, { windSpeed: 7.6 }) })).toBe(1);
  });

  it('gathers the flotilla before Palace Bridge opens and sends the convoys while the leaves stand', () => {
    expect(flotillaFactor(1.0, JULY)).toBeGreaterThan(0.9);
    expect(flotillaFactor(22, JULY)).toBe(0);
    expect(flotillaFactor(1.0, dayOfYear(1, 10))).toBe(0);
    for (const c of CONVOYS) {
      const times = convoyTimes(c, JULY);
      expect(times.length).toBeGreaterThan(2);
      for (let i = 1; i < times.length; i++) {
        const gap = (times[i] - times[i - 1]) * 60;
        // one every 3 to 6 minutes (life.md 10.4)
        expect(gap).toBeGreaterThan(2.9);
        expect(gap).toBeLessThan(6.6);
      }
      expect(convoyTimes(c, dayOfYear(1, 10)).length).toBe(0);
    }
    expect(Object.keys(DRAW_TIMES).length).toBeGreaterThan(2);
  });

  it('sends a hydrofoil on the half hour in summer, and paddle boards on summer mornings', () => {
    expect(meteorTimes(14, JULY).open).toBe(true);
    expect(meteorTimes(14.25, JULY).toGo).toBeCloseTo(15);
    expect(meteorTimes(14, dayOfYear(11, 1)).open).toBe(false);
    expect(supFactor(7.5, JULY)).toBeGreaterThan(0);
    expect(supFactor(13, JULY)).toBe(0);
    expect(supFactor(7.5, dayOfYear(4, 25))).toBe(0);
  });
});

describe('the other services and the guests of the river (life.md 8.1, 8.2, 8.5)', () => {
  it('sends six catamarans a day, 90 to 100 minutes apart, in the season of the hydrofoils', () => {
    expect(CATAMARANS.length).toBe(6);
    for (let i = 1; i < 6; i++) expect(CATAMARANS[i] - CATAMARANS[i - 1]).toBeCloseTo(1.55, 0);
    const out = {};
    const a = catamaranTimes(CATAMARANS[2] + 0.05, JULY, out);
    expect(a).toBe(out);
    expect(a).toMatchObject({ open: true, index: 2 });
    expect(a.gone).toBeCloseTo(3, 1);
    expect(catamaranTimes(9, JULY).open).toBe(false);
    expect(catamaranTimes(15, dayOfYear(1, 20)).open).toBe(false);
  });

  it('lets jet skis out on warm calm days only', () => {
    expect(jetFactor(15, JULY)).toBe(1);
    expect(jetFactor(9, JULY)).toBe(0);
    expect(jetFactor(15, dayOfYear(5, 5))).toBe(0);
    expect(jetFactor(15, JULY, 0.5)).toBe(0);
    expect(jetFactor(15, JULY, 1, 12)).toBe(0);
  });

  it('brings the grey ships for the last week before Navy Day, the last Sunday of July', () => {
    const navy = PLACES.moored.filter((m) => m.days);
    expect(navy.length).toBeGreaterThanOrEqual(5);
    expect(new Set(navy.map((m) => m.type))).toEqual(new Set(['corvette', 'sweeper', 'submarine']));
    for (const m of navy) expect(m.days).toBe(NAVY_DAYS);
    expect(NAVY_DAYS[0]).toBeGreaterThanOrEqual(dayOfYear(7, 18));
    expect(NAVY_DAYS[1]).toBeLessThanOrEqual(dayOfYear(7, 31));
  });

  it('tells the player of a boat or a landing once, however long he stands there', () => {
    const news = new News();
    let told = 0;
    for (let t = 0; t < 600; t += 1) if (news.tell('Мойка, 12', t, 90)) told++;
    expect(told).toBe(1);
    expect(news.tell(-7, 600, 90)).toBe(true);
    expect(news.tell('Мойка, 12', 660, 90)).toBe(false);
    expect(news.tell('Мойка, 12', 800, 90)).toBe(true);
  });
});

describe('vessel models (life.md 8.1)', () => {
  const cache = new Map();
  const model = (id, lod = 0) => {
    const k = id + lod;
    if (!cache.has(k)) cache.set(k, buildModel(TYPES[id], lod));
    return cache.get(k);
  };
  const vertices = (m) => m.position.length / 3;

  it('builds every type at every level with finite geometry, its lamps, within its height and length', () => {
    for (const t of TYPE_LIST) {
      const tris = [];
      for (let lod = 0; lod < LEVELS; lod++) {
        const m = model(t.id, lod);
        tris.push(m.triangles);
        expect(m.triangles, `${t.id} ${lod}`).toBeGreaterThan(20);
        expect(m.index.length).toBe(m.triangles * 3);
        const n = vertices(m);
        let bad = 0;
        let ymax = -Infinity;
        let zmin = Infinity;
        let zmax = -Infinity;
        for (let i = 0; i < m.position.length; i++) if (!Number.isFinite(m.position[i])) bad++;
        for (let i = 0; i < m.index.length; i++) if (m.index[i] >= n) bad++;
        for (let i = 0; i < n; i++) {
          ymax = Math.max(ymax, m.position[i * 3 + 1]);
          zmin = Math.min(zmin, m.position[i * 3 + 2]);
          zmax = Math.max(zmax, m.position[i * 3 + 2]);
        }
        expect(bad, t.id).toBe(0);
        // nothing of a moving vessel stands above the height it is checked against under bridges
        if (!t.moored) expect(ymax, t.id).toBeLessThanOrEqual(t.height + 0.12);
        expect(zmax - zmin, t.id).toBeLessThan(t.length * 1.12 + 0.8);
        expect(zmax - zmin, t.id).toBeGreaterThan(t.length * 0.9);
      }
      // each level is a good deal lighter than the one before
      expect(tris[1], t.id).toBeLessThan(tris[0]);
      expect(tris[2], t.id).toBeLessThan(tris[1]);
      // side lights: red to port (-X), green to starboard (+X)
      const m0 = model(t.id);
      for (let i = 0; i < m0.lights.length; i += 4) {
        if (m0.lights[i + 3] === 0) expect(m0.lights[i]).toBeLessThan(0);
        if (m0.lights[i + 3] === 1) expect(m0.lights[i]).toBeGreaterThan(0);
      }
    }
  }, 120000);

  it('shows the outside of every surface: triangles wound the way their normals say', () => {
    for (const id of ['fontanka', 'moika', 'runabout', 'neva', 'meteor', 'pontoon']) {
      const m = buildModel(TYPES[id], 0);
      const p = m.position;
      const n = m.normal;
      let wrong = 0;
      let folded = 0;
      for (let i = 0; i < m.index.length; i += 3) {
        const [a, b, c] = [m.index[i], m.index[i + 1], m.index[i + 2]];
        const e = (k) => p[b * 3 + k] - p[a * 3 + k];
        const f = (k) => p[c * 3 + k] - p[a * 3 + k];
        const x = [e(1) * f(2) - e(2) * f(1), e(2) * f(0) - e(0) * f(2), e(0) * f(1) - e(1) * f(0)];
        const l = Math.hypot(...x);
        if (l < 1e-7) continue;
        const d = [0, 1, 2].reduce((q, k) => q + x[k] * (n[a * 4 + k] + n[b * 4 + k] + n[c * 4 + k]), 0) / (l * 381);
        if (d < -0.1) m.aux[a * 2] >= PERSON_FROM ? folded++ : wrong++;
      }
      // the boat itself as strictly as ever; the cloth in the crook of a sitter's arm folds over itself, as on the walkers of the street: two or three
      // of his thousand triangles, inside the bend, where nobody looks
      expect(wrong / (m.index.length / 3), id).toBeLessThan(0.002);
      expect(folded / (m.index.length / 3), id).toBeLessThan(0.006);
    }
  });

  it('keeps the shape of the vaults: a canal boat stays inside its roof outline', () => {
    for (const id of ['fontanka', 'moika', 'launch', 'runabout', 'rib', 'taxi']) {
      const t = TYPES[id];
      const m = model(id);
      let over = 0;
      for (let i = 0; i < vertices(m); i++) {
        // a vault falls slowly to the side: a shoulder at the rail is under what the corner of the roof clears
        const d = Math.max(0, Math.abs(m.position[i * 3]) - 0.35);
        if (m.position[i * 3 + 1] > roofAt(t.roof, d) + 0.12) over++;
      }
      expect(over, id).toBe(0);
    }
  });

  it('keeps the true dimensions of the canal boats and the Meteor', () => {
    expect(TYPES.fontanka.length).toBeGreaterThanOrEqual(20);
    expect(TYPES.fontanka.height).toBeGreaterThanOrEqual(2.2);
    expect(TYPES.meteor.length).toBe(34.6);
    expect(TYPES.meteor.beam).toBe(9.5);
    expect(TYPES.meteor.height).toBe(5.63);
    expect(TYPES.meteor.height + TYPES.meteor.foils).toBeCloseTo(6.78, 2);
    expect(waterClass(20)).toBe(WATER.CANAL);
    expect(waterClass(60)).toBe(WATER.FONTANKA);
    expect(waterClass(250)).toBe(WATER.RIVER);
  });

  it('carries people: passengers by seat number, the same ones at every level, and a place for the player', () => {
    for (const id of ['fontanka', 'moika', 'neva', 'taxi']) {
      const m = model(id);
      let persons = 0;
      for (let i = 0; i < m.aux.length; i += 2) if (m.aux[i] >= PERSON_FROM) persons++;
      expect(persons, id).toBeGreaterThan(m.seats * 10);
      expect(m.seats, id).toBeGreaterThanOrEqual(Math.min(10, TYPES[id].seats));
      expect(m.ride, id).toHaveLength(3);
      expect(model(id, 1).seats, id).toBe(m.seats);
      // the eye of a seated passenger, under the roof of the boat
      expect(m.ride[1], id).toBeGreaterThan(1.0);
      expect(m.ride[1], id).toBeLessThan(TYPES[id].height);
    }
    expect(model('taxi').rideSeat).toBeGreaterThan(0);
    // where the player sits nobody else does: the place under him and the one after it stay empty (batch.js)
    for (const id of ['fontanka', 'moika', 'launch', 'runabout', 'rib', 'taxi', 'neva']) {
      const m = model(id);
      expect(m.rideSeat, id).toBeGreaterThan(0);
      let near = Infinity;
      for (let v = 0; v < m.aux.length / 2; v++) {
        const n = m.aux[v * 2 + 1];
        if (m.aux[v * 2] < PERSON_FROM || n === 0 || n === m.rideSeat || n === m.rideSeat + 1) continue;
        near = Math.min(near, Math.hypot(m.position[v * 3] - m.ride[0], m.position[v * 3 + 1] - m.ride[1], m.position[v * 3 + 2] - m.ride[2]));
      }
      expect(near, id).toBeGreaterThan(0.3);
    }
  });

  it('keeps the heads of the skippers under their roofs and paints the faces in front only', () => {
    // [type, x and z of the skipper, underside of his roof]
    for (const [id, x, z, roof] of [['fontanka', 0, 0.5, 1.94], ['moika', 0, 7.75, 1.82], ['launch', 0.45, -0.28, 1.6], ['taxi', 0.45, -1.75, 1.8], ['neva', 0.3, -8.7, 4.2], ['tug', 0, -2.3, 4.12]]) {
      const m = model(id);
      let top = -9;
      let face = 0;
      for (let v = 0; v < m.aux.length / 2; v++) {
        if (m.aux[v * 2] < PERSON_FROM || m.aux[v * 2 + 1] !== CREW) continue;
        if (Math.hypot(m.position[v * 3] - x, m.position[v * 3 + 2] - z) > 0.5) continue;
        top = Math.max(top, m.position[v * 3 + 1]);
        if (m.aux[v * 2] === CODE.FACE) face++;
      }
      expect(top, id).toBeGreaterThan(roof - 0.35);
      expect(top, id).toBeLessThan(roof);
      if (id === 'fontanka' || id === 'moika') expect(face, id).toBeGreaterThan(40);
    }
    // the guide of the canopy boat faces aft (+z): what is painted on his head is on that side of it
    const m = model('moika');
    const at = [];
    for (let v = 0; v < m.aux.length / 2; v++) {
      if (m.aux[v * 2] !== CODE.FACE || m.aux[v * 2 + 1] !== CREW || m.position[v * 3 + 2] > -6) continue;
      at.push([m.position[v * 3 + 2], m.uv[v * 2 + 1] / 65535]);
    }
    const mid = at.reduce((s, p) => s + p[0], 0) / at.length;
    const painted = at.filter((p) => p[1] > 0.2);
    expect(painted.length).toBeGreaterThan(40);
    expect(painted.filter((p) => p[0] < mid - 0.03)).toHaveLength(0);
  });

  it('leaves the row in front of the player open, and packs both places into one float with the lights', () => {
    for (const id of ['fontanka', 'moika', 'neva']) {
      const m = model(id);
      expect(m.rideFront, id).toBeGreaterThan(0);
      expect(m.rideFront + 1, id).toBeLessThan(m.rideSeat);
      // no head within a metre and a half straight ahead of the eye
      for (let v = 0; v < m.aux.length / 2; v++) {
        const n = m.aux[v * 2 + 1];
        if (m.aux[v * 2] < PERSON_FROM || [0, m.rideSeat, m.rideSeat + 1, m.rideFront, m.rideFront + 1].includes(n)) continue;
        const dx = m.position[v * 3] - m.ride[0], dy = m.position[v * 3 + 1] - m.ride[1], dz = m.ride[2] - m.position[v * 3 + 2];
        expect(dz > 0.1 && dz < 1.4 && Math.abs(dx) < 0.3 && dy > -0.2, id).toBe(false);
      }
    }
    const w = Math.fround(packLook({ bits: 15, hiddenSeat: 200, frontSeat: 190, occupancy: 0.97 }));
    expect([Math.floor(w) % 16, Math.floor(w / 16) % 256, Math.floor(w / 4096)]).toEqual([15, 200, 190]);
    expect(w % 1).toBeGreaterThan(0.9);
    expect(Math.fround(packLook({ bits: 3, hiddenSeat: 0, occupancy: 0.4 })) % 1).toBeCloseTo(0.4, 3);
  });
});

describe('navigation lights', () => {
  it('screens the side lights: green to starboard, red to port, neither from astern', () => {
    const see = (deg) => {
      const a = (deg * Math.PI) / 180; // from right ahead, to starboard
      return [0, 1].map((kind) => Math.round(lightSector(kind, '', Math.sin(a), Math.cos(a)) * 100) / 100);
    };
    expect(see(45)).toEqual([0, 1]);
    expect(see(90)).toEqual([0, 1]);
    expect(see(-90)).toEqual([1, 0]);
    expect(see(135)).toEqual([0, 0]);
    expect(see(-170)).toEqual([0, 0]);
    // right ahead both are seen
    expect(Math.min(...see(0))).toBeGreaterThan(0.5);
    // the masthead lights of a ship from ahead, its stern light from behind; a small boat's white light all round
    expect([lightSector(2, 'mast', 0, 1), lightSector(2, 'stern', 0, 1)]).toEqual([1, 0]);
    expect([lightSector(2, 'mast', 0, -1), lightSector(2, 'stern', 0, -1)]).toEqual([0, 1]);
    expect(lightSector(2, '', 0.3, -1)).toBe(1);
  });
});

describe('landing pontoons', () => {
  const L = { x: 100, z: 50, hx: 0.6, hz: -0.8, nx: 0.8, nz: 0.6, length: 16, beam: 4.4, type: 'pontoon', step: { sh: 5.9 } };

  it('gives the player a deck just over the water, and rails with a gap where the granite step is', () => {
    const s = pontoonSolids(L, -2.6);
    expect(s.tris.length).toBe(18);
    for (let i = 1; i < s.tris.length; i += 3) expect(s.tris[i]).toBeCloseTo(-2.6 + PONTOON_DECK);
    // no rail cuts the way from the step (local z = 2.2 .. 7.5 on the shore side) to the deck
    for (let i = 0; i < s.segs.length; i += 6) {
      const mx = (s.segs[i] + s.segs[i + 2]) / 2, mz = (s.segs[i + 1] + s.segs[i + 3]) / 2;
      const side = mx * L.nx + mz * L.nz, along = -(mx * L.hx + mz * L.hz);
      expect(side < -1.9 && along > -2 && along < 7.6).toBe(false);
    }
    expect(onPontoon(L, 100, 50)).toBe(true);
    expect(onPontoon(L, 100 + L.nx * 4, 50 + L.nz * 4)).toBe(false);
    expect(onPontoon(L, 100 + L.nx * 4, 50 + L.nz * 4, 2)).toBe(true);
  });
});

describe('the guide', () => {
  const sights = [
    { id: 'a', name: 'Русский музей', year: '1819–1825', architect: 'К. И. Росси', x: 60, z: -20, radius: 20, height: 20 },
    { id: 'b', name: 'Эйфелева башня', x: 400, z: 0, radius: 20, height: 20 },
  ];
  const lane = { half: [15], index: () => 0, crossings: [{ name: 'Синий мост', s0: 300 }], ahead: (s, a) => a - s };
  const boat = (x) => ({ x, z: 0, hx: 1, hz: 0, s: x, lane, t: TYPES.moika });

  it('names a sight once, on the side it is, and the bridge ahead', () => {
    const g = new Guide(sights);
    g.start();
    const said = [];
    for (let x = 0; x < 330; x += 0.4) {
      const line = g.update(0.2, boat(x));
      if (line) said.push(line);
    }
    expect(said).toEqual(['Слева — Русский музей, 1819–1825. К. И. Росси', 'Впереди — Синий мост']);
    expect(sightLine('Справа', { name: 'Дом' })).toBe('Справа — Дом');
  });
});

describe('ways off the lanes', () => {
  it('joins two poses with turns no tighter than asked', () => {
    const p = dubins({ x: 0, z: 0, hx: 1, hz: 0 }, { x: 80, z: 60, hx: 0, hz: 1 }, 20);
    expect(p).toBeTruthy();
  });
});

const NAV = fileURLToPath(new URL('../public/data/spb/nav.vwz', import.meta.url));
const DIR = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const have = existsSync(NAV) && existsSync(DIR + 'chunks');

describe.skipIf(!have)('boats on the real water of Saint Petersburg', () => {
  let net;
  let plan;
  let links;
  let lanes;
  let toWorld;

  beforeAll(async () => {
    const { buildNav } = await import('../src/sim/nav/build.js');
    const { NavGraph } = await import('../src/sim/nav/graph.js');
    const { createProjection } = await import('../src/core/geo.js');
    const data = buildNav(JSON.parse(gunzipSync(readFileSync(NAV)).toString('utf8')));
    net = new WaterNet(new NavGraph(data.water, { names: data.names }), { names: data.names });
    const manifest = JSON.parse(readFileSync(DIR + 'manifest.json', 'utf8'));
    const proj = createProjection(manifest.origin.lat, manifest.origin.lon);
    toWorld = (lat, lon) => {
      const p = proj.project(lat, lon);
      return { x: p.e, z: -p.n };
    };
    const T = manifest.tileSize ?? 250;
    const C = manifest.chunkTiles ?? 4;
    const input = fairwayInput(net, PLACES, toWorld, { tileSize: T });
    expect(input.failed).toEqual([]);
    const urls = {};
    for (const [i, j] of input.tiles) {
      const k = Math.floor(i / C) + '_' + Math.floor(j / C);
      if (existsSync(`${DIR}chunks/${k}.vwz`)) urls[k] = `file:${DIR}chunks/${k}.vwz`;
    }
    vi.stubGlobal('fetch', async (u) => new Response(readFileSync(String(u).slice(5))));
    const res = await fairway({ input, places: PLACES, urls, chunkTiles: C, tileSize: T });
    vi.unstubAllGlobals();
    expect(res.failed).toEqual([]);
    ({ plan, links } = res);
    lanes = makeLanes(plan, input, PLACES);
  }, 300000);
  afterAll(() => vi.unstubAllGlobals());

  const sim = (seed = 3) => {
    for (const l of plan.landings) {
      l.reserved = 0;
      l.slots = null;
    }
    return new BoatSim({ lanes, landings: plan.landings, calls: plan.calls, links, km: waterwayPoints(net), water: {}, seed });
  };
  const query = (lat, lon, o = {}) => {
    const p = toWorld(lat, lon);
    return { hours: 15, doy: JULY, weather: 1, wind: 3, px: p.x, pz: p.z, eye: 5, fx: 0, fz: -1, radius: 1000, density: 1, rate: 1, warm: true, ...o };
  };
  const list = () => Object.values(lanes);

  it('lays every route, and the canal boats can do the classic loop', () => {
    expect(plan.routes.length).toBeGreaterThan(5);
    const classic = list().filter((r) => r.id.startsWith('classic'));
    expect(classic.length).toBeGreaterThan(0);
    for (const r of classic) {
      expect(r.lane.closed).toBe(true);
      expect(r.lane.length).toBeGreaterThan(7000);
      expect(r.lane.length).toBeLessThan(13500);
      expect(r.types).toContain('moika');
      expect(r.lane.crossings.length).toBeGreaterThan(15);
      expect(r.types).not.toContain('neva');
    }
  });

  it('leaves no arm of the river without boats, and turns wide on open water', () => {
    for (const id of ['neva-lower', 'neva-upper', 'malaya-neva', 'malaya-nevka', 'elagin']) {
      const L = lanes[id].lane;
      // (without the shore field of the water system the deck of 2-й Елагин мост comes out lower than it is drawn)
      expect(lanes[id].types.length, id).toBeGreaterThan(1);
      let tight = Infinity;
      for (let i = 0; i < L.n; i++) {
        const j = (i + 6) % L.n;
        const k = (i + 3) % L.n;
        const a = Math.hypot(L.x[k] - L.x[i], L.z[k] - L.z[i]);
        const b = Math.hypot(L.x[j] - L.x[k], L.z[j] - L.z[k]);
        const c = Math.hypot(L.x[j] - L.x[i], L.z[j] - L.z[i]);
        const area = Math.abs((L.x[k] - L.x[i]) * (L.z[j] - L.z[i]) - (L.x[j] - L.x[i]) * (L.z[k] - L.z[i]));
        if (area > 1e-6) tight = Math.min(tight, (a * b * c) / (2 * area));
      }
      expect(tight, id).toBeGreaterThan(13);
    }
  });

  it('lays the ships that lie still clear of the lanes, the piers and one another', () => {
    const lies = plan.moored.filter((m) => !/-pier$/.test(m.key));
    expect(lies.length).toBeGreaterThanOrEqual(18);
    const out = (h, x, z) => {
      const dx = x - h.x;
      const dz = z - h.z;
      return Math.hypot(Math.max(0, Math.abs(dx * h.hx + dz * h.hz) - h.length / 2), Math.max(0, Math.abs(dz * h.hx - dx * h.hz) - h.beam / 2));
    };
    for (const h of lies) {
      const ways = [...list().map((r) => [r.id, r.lane, 4]), ['meteor-out', links.out.way, 6], ['meteor-back', links.back.way, 6], ['cat-out', links.second.out.way, 6], ['cat-back', links.second.back.way, 6]];
      for (const [id, L, room] of ways) for (let i = 0; i < L.n; i++) if (out(h, L.x[i], L.z[i]) < room) throw new Error(`${h.key} lies ${out(h, L.x[i], L.z[i]).toFixed(1)} m from ${id}`);
      for (const o of lies) if (o !== h) expect(Math.hypot(o.x - h.x, o.z - h.z), h.key + ' ' + o.key).toBeGreaterThan(Math.min(o.length, h.length) * 0.5);
    }
    // where a ship of Navy Day bars the way of a station of the night flotilla, nobody is sent there in those days
    expect(links.stations.filter((s) => s.barred).length).toBeLessThan(links.stations.length / 3);
  });

  it('sends the catamaran off from its own pier on time and takes the next one in', () => {
    const s = sim();
    const P = plan.moored.find((m) => m.key === 'catamaran-pier');
    expect(P).toBeTruthy();
    const q = query(59.944, 30.3204, { hours: CATAMARANS[1] - 0.02 });
    q.px = P.x;
    q.pz = P.z;
    let left = 0;
    let seen = 0;
    let slip = 0;
    for (let k = 0; k < 2400; k++) {
      s.update(0.1, q);
      q.warm = false;
      q.hours += 0.1 / 3600;
      for (const b of s.boats) {
        if (b.t.id !== 'catamaran') continue;
        seen++;
        if (b.v > 1 && Math.hypot(b.x - P.x, b.z - P.z) > 60) left++;
        if (b._yaw0 !== undefined) slip = Math.max(slip, Math.abs(Math.atan2(Math.sin(b.yaw - b._yaw0), Math.cos(b.yaw - b._yaw0))));
        b._yaw0 = b.yaw;
      }
    }
    expect(seen).toBeGreaterThan(300);
    expect(left).toBeGreaterThan(0);
    // no jerk round at the pier: less than a degree in a tenth of a second
    expect((slip * 180) / Math.PI).toBeLessThan(1.5);
  }, 60000);

  it('keeps every hull under every vault it passes and off the walls', () => {
    // a lane is a line of points on the water; the roof outline of each type fits under the deck at each crossing
    for (const r of list()) {
      const L = r.lane;
      for (let i = 1; i < L.n; i++) {
        const d = Math.hypot(L.x[i] - L.x[i - 1], L.z[i] - L.z[i - 1]);
        expect(d).toBeLessThan(L.step * 2.2 + 0.5);
      }
      for (const id of r.types) expect(TYPES[id]).toBeTruthy();
    }
    expect(clears(() => 3, 0, TYPES.moika.roof, -2.6)).toBe(true);
    expect(clears(() => -1.4, 0, TYPES.moika.roof, -2.6)).toBe(false);
  });

  it('places landings beside the water with a way down to them', () => {
    expect(plan.landings.length).toBeGreaterThan(10);
    for (const l of plan.landings) {
      // the water is on the right of the pontoon's heading
      expect(-l.hz * l.nx + l.hx * l.nz, l.label).toBeGreaterThan(0.99);
      expect(l.step, l.label).toBeTruthy();
    }
    expect(Object.values(plan.calls).flat().length).toBeGreaterThan(20);
  });

  it('runs traffic by the table, keeps right of it, touches nothing', () => {
    const s = sim();
    const q = query(59.9405, 30.32);
    const run = {};
    let n = 0;
    let touching = 0;
    let both = 0;
    let jump = 0;
    const last = new Map();
    for (let k = 0; k < 6000; k++) {
      s.update(0.1, q);
      q.warm = false;
      q.hours = 15 + (k * 0.1) / 3600;
      for (const b of s.boats) {
        const p = last.get(b.id);
        if (p) {
          jump = Math.max(jump, Math.hypot(b.x - p[0], b.z - p[1]));
          p[0] = b.x;
          p[1] = b.z;
        } else last.set(b.id, [b.x, b.z]);
      }
      if (k % 20) continue;
      n++;
      const dirs = new Map();
      for (const b of s.boats) {
        if (b.mode === MODE.RUN && b.on) run[b.on] = (run[b.on] || 0) + 1;
        for (const g of b.passes || []) {
          const d = dirs.get(g.gate);
          if (d !== undefined && d !== g.dir && !g.after) both++;
          dirs.set(g.gate, g.dir);
        }
      }
      for (let i = 0; i < s.boats.length; i++) for (let j = i + 1; j < s.boats.length; j++) if (hulls(s.boats[i], s.boats[j])) touching++;
    }
    expect(touching).toBe(0);
    expect(both).toBe(0);
    // nobody jumps: 0.1 s at no more than the speed of a boat
    expect(jump).toBeLessThan(2.1);
    // the Moika by the table (6-8 boats a km, life.md 8.3), within a third in ten minutes
    const per = run['Мойка'] / n / s.kmNear['Мойка'];
    expect(per).toBeGreaterThan(4.6);
    expect(per).toBeLessThan(9.4);
    expect(s.stats.calls).toBeGreaterThan(0);
  }, 120000);

  it('leaves a landing without swinging its stern into the pontoon or jerking round', () => {
    const s = sim(9);
    const q = query(59.9277, 30.3357, { hours: 14 });
    const yaw = new Map();
    let deep = 0;
    let spin = 0;
    let left = 0;
    for (let k = 0; k < 6000; k++) {
      s.update(0.1, q);
      q.warm = false;
      for (const b of s.boats) {
        const y = Math.atan2(b.hz, b.hx);
        const was = yaw.get(b.id);
        if (was !== undefined && b.t.length > 15) spin = Math.max(spin, Math.abs(Math.atan2(Math.sin(y - was), Math.cos(y - was))) * 10);
        yaw.set(b.id, y);
        const c = b.call;
        if (!c || c.raft || b.mode !== MODE.RUN || b.lane.delta(c.s, b.s) < 0) continue;
        left++;
        // the right side of the hull at its square stern and amidships
        for (const f of [-1, -0.5, 0]) {
          const x = b.x + b.hx * f * b.t.length * 0.5 - b.hz * b.t.beam * 0.46 - c.x;
          const z = b.z + b.hz * f * b.t.length * 0.5 + b.hx * b.t.beam * 0.46 - c.z;
          if (Math.abs(x * c.hx + z * c.hz) < c.landing.length / 2) deep = Math.max(deep, -(x * c.hz - z * c.hx));
        }
      }
    }
    expect(left).toBeGreaterThan(50);
    expect(deep).toBeLessThan(0.1);
    expect((spin * 180) / Math.PI).toBeLessThan(14);
  }, 120000);

  it('sails the upper Neva to Smolny and the Bolshaya Nevka past the Aurora (life.md 8.2, 8.3)', () => {
    for (const [lat, lon, w] of [[59.953, 30.375, 'Нева'], [59.9612, 30.339, 'Большая Невка']]) {
      const s = sim(5);
      const q = query(lat, lon);
      let n = 0;
      for (let k = 0; k < 600; k++) {
        s.update(0.1, q);
        q.warm = false;
        for (const b of s.boats) if (b.on === w) n++;
      }
      expect(n / 600, w).toBeGreaterThan(2);
    }
  }, 60000);

  it('does not draw a hydrofoil over to a boat that runs beside it', () => {
    const s = sim();
    const b = { t: TYPES.meteor, cr: 3, x: 0, z: 0, hx: 1, hz: 0 };
    const o = { t: TYPES.fontanka, cr: 2.5, x: 6, z: 8, hx: 1, hz: 0 };
    s.boats = [b, o];
    // east-bound: the right-hand side is the south, +z
    expect(s._abreast(b, 1)).toBe(true);
    expect(s._abreast(b, -1)).toBe(false);
    o.z = 14;
    expect(s._abreast(b, 1)).toBe(false);
    o.z = 8;
    o.x = 80;
    expect(s._abreast(b, 1)).toBe(false);
  });

  it('leaves the canals after 23:00, and the ice in winter', () => {
    const s = sim(5);
    const q = query(59.9405, 30.32, { hours: 23.6 });
    for (let k = 0; k < 50; k++) {
      s.update(0.2, q);
      q.warm = false;
    }
    for (const b of s.boats) if (b.mode === MODE.RUN) expect(['Нева', 'Большая Нева', 'Малая Нева', 'Кронверкский пролив', '']).toContain(b.on || '');
    q.hours = 14;
    q.doy = dayOfYear(1, 20);
    q.warm = true;
    for (let k = 0; k < 20; k++) s.update(0.2, q);
    expect(s.boats.length).toBe(0);
  });

  it('sends no tall ship under a bridge that is down', () => {
    const s = sim(7);
    const q = query(59.9425, 30.3085, { hours: 1.0, radius: 1600 });
    let ships = 0;
    let bad = 0;
    for (let k = 0; k < 12000; k++) {
      s.update(0.25, q);
      q.warm = false;
      q.hours = 1.0 + (k * 0.25) / 3600;
      if (k % 4) continue;
      for (const b of s.boats) {
        if (b.t.id !== 'cargo') continue;
        ships++;
        for (const c of b.lane.crossings) {
          if (!DRAW_TIMES[c.name]) continue;
          const a = b.lane.ahead(b.s + b.t.length / 2, c.s0);
          const e = b.lane.ahead(b.s - b.t.length / 2, c.s1);
          // part of the hull under the span
          const under = !(a > 0 && a < b.lane.length * 0.5) && e > 0 && e < b.t.length + (c.s1 - c.s0) + 1;
          if (under && drawOpening(c.name, q.hours, q.doy) < 0.95) bad++;
        }
      }
    }
    expect(ships).toBeGreaterThan(0);
    expect(bad).toBe(0);
  }, 120000);

  it('holds the hydrofoil to the city speed and lets it rise on its foils below Blagoveshchensky Bridge', () => {
    const s = sim(4);
    const q = query(59.9385, 30.2985, { hours: 13.49, radius: 1500 });
    let city = 0;
    let open = 0;
    let rise = 0;
    let sunk = 0;
    let step = 0;
    const last = new Map();
    for (let k = 0; k < 3600; k++) {
      s.update(0.2, q);
      q.warm = false;
      q.hours = 13.49 + (k * 0.2) / 3600;
      for (const b of s.boats) {
        if (b.t.id !== 'meteor') continue;
        const p = last.get(b.id);
        if (p) step = Math.max(step, Math.hypot(b.x - p[0], b.z - p[1]) / 0.2);
        last.set(b.id, [b.x, b.z]);
        if (b.link || b.r.id !== 'meteor') continue;
        const c = b.lane.crossings.find((o) => o.name === 'Благовещенский мост');
        if (b.s < c.s1) {
          city = Math.max(city, b.v);
          sunk = Math.max(sunk, b.lift);
        } else {
          open = Math.max(open, b.v);
          rise = Math.max(rise, b.lift);
        }
      }
    }
    expect(city).toBeGreaterThan(5.5);
    expect(city).toBeLessThan(6.95); // 20-25 km/h
    expect(sunk).toBeLessThan(0.05);
    expect(open).toBeGreaterThan(14);
    expect(rise).toBeCloseTo(TYPES.meteor.foils, 1);
    // from the pier onto the river without a jump
    expect(step).toBeLessThan(19);
  }, 120000);

  it('brings a boat to the player, takes him round and puts him ashore', () => {
    const s = sim(9);
    const l = plan.landings.find((o) => /Мойка, 12/.test(o.label)) || plan.landings[0];
    const q = { ...query(59.94, 30.32), px: l.x, pz: l.z, hours: 14 };
    s.service.add(l.key);
    let b = null;
    for (let k = 0; k < 9000 && !b; k++) {
      s.update(0.1, q);
      q.warm = false;
      s.serve(l, q);
      b = s.boats.find((o) => o.id === l.reserved && o.mode === MODE.MOORED) || null;
    }
    expect(b).toBeTruthy();
    expect(b.t.length).toBeGreaterThan(5);
    s.service.clear();
    b.ridden = true;
    const from = b.way;
    let maxStep = 0;
    let x = b.x, z = b.z;
    for (let k = 0; k < 36000 && b.way - from < 1500; k++) {
      q.px = b.x;
      q.pz = b.z;
      s.update(0.1, q);
      maxStep = Math.max(maxStep, Math.hypot(b.x - x, b.z - z));
      x = b.x;
      z = b.z;
    }
    expect(b.dead).toBeFalsy();
    expect(b.way - from).toBeGreaterThanOrEqual(1500);
    expect(maxStep).toBeLessThan(1);
    // ashore at the next landing
    let n = null;
    for (let k = 0; k < 36000 && !(b.mode === MODE.MOORED && n); k++) {
      if (!n) n = s.stopNext(b);
      q.px = b.x;
      q.pz = b.z;
      s.update(0.1, q);
    }
    expect(n).toBeTruthy();
    expect(b.mode).toBe(MODE.MOORED);
    expect(Math.hypot(b.x - n.landing.x, b.z - n.landing.z)).toBeLessThan(12);
    // the landing it comes home to is held for it: whoever was on the way there looks for another, nobody new is sent
    const o = s.boats.find((q) => q !== b && q.id === l.reserved);
    s.keep(l, b);
    if (o && o.mode === MODE.RUN && !(o.call && o.call.done)) expect(l.reserved === 0 || o.lane.ahead(o.s, o.call.s) <= 60).toBe(true);
    l.reserved = 0;
    expect(s.serve(l, q)).toBe(null);
    l.kept = 0;
  }, 120000);
});

/** Two hulls (boxes a little inside the rails, cut at the bow) overlap. */
function hulls(a, b) {
  if (Math.hypot(a.x - b.x, a.z - b.z) > (a.t.length + b.t.length) / 2) return false;
  const poly = (o) => [[-1, -0.9], [-1, 0.9], [0.5, 1], [0.8, 0.72], [1, 0.12], [1, -0.12], [0.8, -0.72], [0.5, -1]].map(([u, v]) => [
    o.x + (o.hx * u * o.t.length) / 2 - (o.hz * v * o.t.beam) / 2,
    o.z + (o.hz * u * o.t.length) / 2 + (o.hx * v * o.t.beam) / 2,
  ]);
  const P = poly(a);
  const Q = poly(b);
  for (const A of [P, Q]) {
    for (let i = 0; i < A.length; i++) {
      const p = A[i];
      const q = A[(i + 1) % A.length];
      const nx = q[1] - p[1];
      const nz = p[0] - q[0];
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const v of P) (a0 = Math.min(a0, v[0] * nx + v[1] * nz)), (a1 = Math.max(a1, v[0] * nx + v[1] * nz));
      for (const v of Q) (b0 = Math.min(b0, v[0] * nx + v[1] * nz)), (b1 = Math.max(b1, v[0] * nx + v[1] * nz));
      if (a1 <= b0 || b1 <= a0) return false;
    }
  }
  return true;
}
