import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NEUTRAL, cityModule, useCity, withNeutral } from '../src/cities/index.js';
import { TIER_A_NAMES as SPB_A } from '../src/cities/spb/streets.js';
import { TIER_A_NAMES as MSK_A } from '../src/cities/msk/streets.js';
import { ownTier } from '../src/world/facade/streets.js';
import { facadeZones } from '../src/world/facade/zones.js';
import { LAMP_STRIDE, LIGHT, TYPE } from '../src/world/lamps/catalog.js';
import { placeTile, wayTier } from '../src/world/lamps/place.js';
import { Demand, ZONE, bandValue, streetZone } from '../src/sim/people/demand.js';
import { KIND } from '../src/sim/people/look.js';

describe('the city module', () => {
  it('is found by the id of the city', async () => {
    expect((await cityModule('spb')).id).toBe('spb');
    expect((await cityModule('msk')).id).toBe('msk');
  });
  it('gives a city without a module the neutral rules', async () => {
    const m = await cityModule('_test');
    expect(m).toEqual({ ...NEUTRAL, id: '_test' });
  });
  it('gives every city a climate, quick dates and seasons that make sense', async () => {
    for (const id of ['spb', 'msk', '_test']) {
      const m = await cityModule(id);
      for (let k = 0; k < 12; k++) expect(Object.values(m.climate.monthly).reduce((a, x) => a + x[k], 0), `${id} ${k}`).toBe(100);
      for (const t of [m.climate.precipDays, m.climate.tempMean, m.climate.tempSwing]) expect(t.length).toBe(12);
      expect(m.climate.wind).toBeGreaterThan(0);
      expect(m.days.length).toBeGreaterThan(3);
      for (const d of m.days) {
        expect(d.label && d.text, id).toBeTruthy();
        expect(new Date(Date.UTC(2026, d.month - 1, d.day)).getUTCMonth()).toBe(d.month - 1);
      }
      for (const [a, b] of [m.birds.swifts, m.birds.gulls.days, m.whiteNights].filter(Boolean)) expect(a > 0 && b > a && b <= 365).toBe(true);
    }
  });
  it('keeps what belongs to Petersburg out of Moscow', async () => {
    const said = JSON.stringify([await cityModule('msk'), await cityModule('_test')], (k, v) => (v instanceof RegExp ? String(v) : v));
    expect(said).not.toMatch(/Нев[аоуы]|Невск|Дворцов|Белые ночи|Петропавл|Эрмитаж/);
    expect((await cityModule('spb')).whiteNights).toEqual([145, 198]);
    expect((await cityModule('msk')).whiteNights).toBe(null);
  });
  it('is one frozen object per city', async () => {
    const m = await cityModule('spb');
    expect(Object.isFrozen(m)).toBe(true);
    expect(await cityModule('spb')).toBe(m);
    expect(Object.isFrozen(withNeutral(null))).toBe(true);
  });
});

/* the streets, the lamps, the people, the kerbs: one table a city for all who ask by the name of a street */
describe('the streets of a city', () => {
  // points of Moscow, planar metres from Red Square
  const TVERSKAYA = [-561, 574];
  const FAR = [9000, 9000];

  it('gives every carriageway of Moscow its tier (docs/style-msk/street.md 2)', async () => {
    const { tierOf, complete, isMain } = (await cityModule('msk')).streets;
    expect(complete).toBe(true);
    const at = (name, cls, p = TVERSKAYA) => tierOf(name, cls, p[0], p[1]);
    for (const [want, name, cls, p] of [
      ['W', 'Третье транспортное кольцо', 'trunk'], ['W', '', 'trunk', FAR], ['W', 'Третье транспортное кольцо', 'primary', [4600, 0]],
      ['R', 'Садовая-Кудринская улица', 'primary', [-2100, 900]], ['R', 'улица Новый Арбат', 'primary', [-1700, -100]], ['R', 'проспект Мира', 'primary', [2134, 8884]],
      ['R', 'Садовая-Самотечная улица', 'secondary', [-300, 2200]],
      ['A', 'Тверская улица', 'primary'], ['A', 'Лубянская площадь', 'primary', [400, 700]],
      ['V', 'Тверской бульвар', 'secondary', [-1200, 1000]], ['V', 'Цветной бульвар', 'secondary', [-200, 1900]],
      ['P', 'улица Арбат', 'pedestrian', [-1739, -443]], ['P', '', 'pedestrian'],
      ['B', 'Большая Полянка', 'secondary', [-300, -1500]], ['B', '', 'primary_link', FAR],
      ['C', 'Столешников переулок', 'residential'], ['C', '', 'unclassified'],
      ['D', '', 'service'], ['D', 'Проезд', 'living_street', FAR],
      ['E', 'Перовская улица', 'tertiary', FAR], ['E', '', 'residential', FAR],
      [undefined, '', 'footway'],
      // the same names in other towns, and a «Вал» that is not on the Garden Ring
      ['C', 'Сущёвский Вал', 'residential', [-1400, 2900]], ['E', 'Тверская улица', 'residential', [-4494, 22475]], ['B', 'Комсомольский проспект', 'primary', [17373, -7481]],
    ]) expect(at(name, cls, p), `${name || '-'} ${cls}`).toBe(want);
    expect(isMain('Тверская улица')).toBe(true);
    expect(isMain('Тверской бульвар')).toBe(false);
  });

  it('keeps the tiers of Petersburg to its own list', async () => {
    const { tierOf, isMain, flood } = (await cityModule('spb')).streets;
    expect(tierOf('Невский проспект', 'primary', 500, 0)).toBe('A');
    expect(tierOf('Невский проспект', 'primary', 2600, 0)).toBe(undefined);
    expect(tierOf('Литейный проспект', 'secondary', 1900, 0)).toBe(undefined);
    expect(isMain('Невский проспект')).toBe(true);
    expect([flood('Дворцовая набережная', 'primary', 0, 0), flood('Миллионная улица', 'residential', 0, 0), flood('улица Марата', 'tertiary', 0, 0)]).toEqual([2, 1, 0]);
  });

  it('tells the shared code the letters it knows', async () => {
    await useCity('msk');
    expect(['Тверская улица', 'Тверской бульвар', 'улица Новый Арбат'].map((n) => ownTier(n, 'primary', -561, 574))).toEqual(['A', 'B', 'B']);
    expect(ownTier('', 'residential', 9000, 9000)).toBe('E');
    expect(wayTier({ k: 'residential', n: 'Столешников переулок' }, -561, 574)).toBe('C');
    await useCity('_test');
    expect(ownTier('Тверская улица', 'primary', 0, 0)).toBe(undefined);
    expect(wayTier({ k: 'primary', n: 'Тверская улица' }, 0, 0)).toBe('B');
    await useCity('spb');
  });

  it('has traffic rows that fall from the peak to the night', async () => {
    for (const id of ['spb', 'msk']) {
      const { flows, flowOf } = (await cityModule(id)).streets;
      for (const r of flows) expect(r.peak > r.mid && r.mid > r.night && r.night > 0, `${id} ${JSON.stringify(r)}`).toBe(true);
      for (const [n, c] of [['Невский проспект', 'primary'], ['Тверская улица', 'primary'], ['', 'service'], ['', 'residential']]) {
        const k = flowOf(n, c, 0, 0);
        expect(k >= -1 && k < flows.length, `${id} ${n}`).toBe(true);
      }
    }
    const { flows, flowOf } = (await cityModule('msk')).streets;
    expect(flows[flowOf('Садовая-Кудринская улица', 'primary', -2100, 900)].perHour).toBe(900);
    expect(flowOf('Тверская улица', 'footway', -561, 574)).toBe(-1);
  });

  it('sends the walkers of Moscow where life.md 6.2 has them', async () => {
    await useCity('msk');
    const zone = (cls, name, e, n) => streetZone(cls, name, 2, e, -n);
    expect(zone('primary', 'Тверская улица', -561, 574)).toBe(ZONE.N1);
    expect(zone('primary', 'Тверская улица', -1344, 1583)).toBe(ZONE.N2);
    expect(zone('pedestrian', 'Никольская улица', 290, 605)).toBe(ZONE.P);
    expect(zone('pedestrian', 'улица Арбат', -1739, -443)).toBe(ZONE.P2);
    expect(zone('tertiary', 'Большая Никитская улица', -988, 305)).toBe(ZONE.NIGHT);
    expect(zone('primary', 'Садовая-Кудринская улица', -2100, 900)).toBe(ZONE.N3);
    expect(zone('residential', 'Перовская улица', 9000, 9000)).toBe(ZONE.E);
    expect(zone('residential', 'Кривоколенный переулок', 900, 700)).toBe(ZONE.C);
    expect(bandValue(ZONE.P, 18.5)).toBe(150);
    const d = new Demand();
    d.setClock({ hour: 18.5, dayOfYear: 152, weekday: 2 });
    for (const z of Object.values(ZONE)) expect(Number.isFinite(d.density(z))).toBe(true);
    expect(d.shares(ZONE.NEVA, new Float32Array(20))[KIND.CADET]).toBe(0);
    await useCity('spb');
    expect(bandValue(ZONE.P, 18.5)).toBe(70);
  });
});

describe('the lamps of a city', () => {
  // a street of 12 m between two rows of houses, a yard drive, a path, a park; lamps of every kind the data has
  const cm = (l) => l.map((v) => Math.round(v * 100));
  const house = (id, x0, y0, x1, y1) => ({ id, p: [cm([x0, y0, x1, y0, x1, y1, x0, y1])], h: 1500, ar: 'eclectic', lv: 4 });
  const tile = (i, j, name) => ({
    i, j,
    ways: [
      { id: 1, k: 'residential', n: name, w: 7, ln: 2, pl: cm([0, 100, 250, 100]) },
      { id: 2, k: 'service', w: 4, pl: cm([0, 200, 250, 200]) },
      { id: 3, k: 'pedestrian', n: 'аллея', w: 4, pl: cm([0, 30, 250, 30]) },
    ],
    land: [], bridges: [], barriers: [],
    buildings: [0, 1, 2, 3].flatMap((k) => [house(10 + k, 10 + 60 * k, 106, 60 + 60 * k, 120), house(20 + k, 10 + 60 * k, 80, 60 + 60 * k, 94)]),
    props: [
      ...[20, 80, 140, 200].map((x) => ({ k: 'lamp', t: 'street', x: x * 100, y: 10500, d: 180 })),
      ...[50, 110].map((x) => ({ k: 'lamp', t: 'street', m: 'wall', x: x * 100, y: 10550, d: 180 })),
      { k: 'lamp', t: 'street', x: 12000, y: 20300, d: 180 },
      { k: 'lamp', t: 'street', x: 12000, y: 3300, d: 180 },
      { k: 'lamp', t: 'park', x: 3000, y: 1000, d: 0 },
    ],
  });
  const lay = (t) => placeTile(t, facadeZones(t, {}), { tileSize: 250 });
  const FOREIGN = [TYPE.NEVSKY, TYPE.CROOK, TYPE.TORCH, TYPE.PARK, TYPE.GLOBE, TYPE.CLUSTER, TYPE.WALL, TYPE.CABLE, TYPE.CONCRETE];

  it('are plain posts in Moscow: none of Petersburg, no cable over the street, no sodium in the centre', async () => {
    for (const city of ['msk', '_test']) {
      await useCity(city);
      for (const [i, j, name] of [[-3, 2, 'Тверская улица'], [-3, 2, 'Столешников переулок'], [30, 30, 'Перовская улица']]) {
        const out = lay(tile(i, j, name));
        const types = [];
        for (let o = 0; o < out.lamps.length; o += LAMP_STRIDE) {
          types.push(out.lamps[o + 4]);
          if (city === 'msk' && i < 0) expect(out.lamps[o + 5]).not.toBe(LIGHT.SODIUM);
        }
        expect(types.length, `${city} ${name}`).toBeGreaterThan(8);
        for (const t of FOREIGN) expect(types, `${city} ${name}`).not.toContain(t);
        expect(types).not.toContain(TYPE.ANCHOR);
        expect(types).toContain(TYPE.PATH);
        expect(types).toContain(TYPE.MAST);
        expect(out.stats.dataCables || 0).toBe(0);
      }
    }
    await useCity('spb');
    const out = lay(tile(1, 0, 'Кузнечный переулок'));
    const types = [];
    for (let o = 0; o < out.lamps.length; o += LAMP_STRIDE) types.push(out.lamps[o + 4]);
    expect(types.some((t) => FOREIGN.includes(t))).toBe(true);
    expect(types).not.toContain(TYPE.PATH);
  });
});

describe('the shared code of the streets, the lamps, the traffic and the people', () => {
  it('names no street of any city and imports no city', () => {
    const files = [];
    const walk = (p) => (statSync(p).isDirectory() ? readdirSync(p).forEach((f) => walk(`${p}/${f}`)) : p.endsWith('.js') && files.push(p));
    for (const p of ['sim/traffic', 'sim/traffic.js', 'sim/people', 'sim/pedestrians.js', 'world/lamps', 'world/lamps.js', 'world/facade', 'world/roads', 'world/roads.js', 'world/vegetation', 'world/vegetation.js']) walk(fileURLToPath(new URL(`../src/${p}`, import.meta.url)));
    expect(files.length).toBeGreaterThan(40);
    // the first word of every name of the two lists, and what the rest of the tables is called by
    const own = [...SPB_A, ...MSK_A].map((n) => n.split(' ').sort((a, b) => b.length - a.length)[0].slice(0, 6)).filter((w) => !/^(улица|площад|проспе|набере|проезд|больша|канала|искусс)/.test(w));
    const names = new RegExp([...new Set(own), 'фонтанк', 'мойки', 'грибоед', 'восстан', 'рубинш', 'арбат', 'никольск', 'садовая-', 'марсов'].join('|'), 'i');
    for (const f of files) {
      if (/\/tools\//.test(f)) continue;
      const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
      expect(code.match(names)?.[0], f).toBe(undefined);
      expect(/from '[^']*cities\/(spb|msk)/.test(code), f).toBe(false);
    }
  });
});
