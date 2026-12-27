/**
 * Moscow by its module (src/cities/msk): plates, banks, bridges, public transport, car plates; no drawbridge, no boat, no carriage;
 * and names that exist in both cities do not bring the rules of the other one.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { theCity, useCity } from '../src/cities/index.js';
import { rng } from '../src/core/rng.js';
import { drawSpan, drawClosed, drawOpening } from '../src/world/bridges/schedule.js';
import { bridgeStyle, wholeDeck, BRIDGE, STRUCT } from '../src/world/bridges/types.js';
import { classifyBank, isBeach, ownCorners, RAIL, WALL } from '../src/world/embankments/rules.js';
import { iceForDay } from '../src/world/water/ice.js';
import { standRules } from '../src/sim/carriages/routes.js';
import { inSeason } from '../src/sim/scooter/rules.js';
import { LIVERY, MODELS, pickLivery, pickModel } from '../src/sim/transit/catalog.js';
import { headwayAt, peakHeadway, serviceAt } from '../src/sim/transit/schedule.js';
import { drawPlateMA, drawPlateMB, plateSize, bellyOutline } from '../src/world/signage/build.js';
import { BodyWriter, Frame, GlyphWriter, LIT } from '../src/world/signage/writer.js';
import { defaultMetrics } from '../src/world/signage/glyphs.js';
import { parseAddress, splitStreetName, wordsFor } from '../src/world/signage/text.js';
import { placeTile } from '../src/world/signage/place.js';
import { facadeZones } from '../src/world/facade/zones.js';
import { drainpipeFeet } from '../src/world/geom/roofscape.js';

beforeAll(() => useCity('msk'));
afterAll(() => useCity('spb'));

/** The same question asked in Petersburg. */
async function inSpb(ask) {
  await useCity('spb');
  const out = ask();
  await useCity('msk');
  return out;
}

describe('what Moscow does not have', () => {
  it('no drawbridge, whatever the name', () => {
    expect(theCity().bridges.draw).toBe(null);
    for (const n of ['Троицкий мост', 'Дворцовый мост', 'Большой Каменный мост']) {
      expect(drawSpan(n)).toBe(null);
      expect(drawClosed(n, 2.5, 200)).toBe(false);
      expect(drawOpening(n, 2.5, 200)).toBe(0);
    }
  });
  it('no boats, no carriages, no trolleybuses', () => {
    expect(theCity().boats).toBe(null);
    expect(theCity().carriages).toBe(null);
    expect(standRules('Дворцовая площадь')).toEqual({ match: 'Дворцовая площадь', wait: [1, 2, 0, 1] });
    expect(theCity().transit.modes).toEqual(['bus', 'tram']);
  });
});

describe('names that both cities have', () => {
  const road = (n, L = 40) => ({ n, k: 'road', L, wt: 1 });
  it('a bridge of the same name gets no dress of Petersburg', async () => {
    for (const n of ['Троицкий мост', 'Каменный мост', 'Красный мост', 'Театральный мост']) {
      expect(theCity().bridges.named[n]).toBe(undefined);
      expect(wholeDeck({ n, L: 17.63 })).toBe(null);
    }
    const here = bridgeStyle(road('Каменный мост'), 'Водоотводный канал', 30, 20);
    const there = await inSpb(() => bridgeStyle(road('Каменный мост'), 'канал Грибоедова', 30, 20));
    expect(here.rail).toBe(RAIL.DEF);
    expect(there.rail).toBe(RAIL.GRI);
    expect(ownCorners('Египетский мост')).toBe(false);
  });
  it('a street of the same name gets no tier of Petersburg', async () => {
    const tier = (n) => theCity().streets.tierOf(n, 'residential', 0, 0);
    const spb = await inSpb(() => tier('Миллионная улица'));
    expect(spb).toBeTruthy();
    expect(tier('Миллионная улица')).not.toBe(spb);
  });
});

describe('the shared code of the signs, the transport and the water front', () => {
  // (boats are left out: they run in Petersburg only so far, their schedules move with the river trams)
  it('names no street, river or bridge of a city and imports no city', () => {
    const files = [];
    const walk = (p) => (statSync(p).isDirectory() ? readdirSync(p).forEach((f) => walk(`${p}/${f}`)) : p.endsWith('.js') && files.push(p));
    for (const p of ['world/signage', 'world/signage.js', 'sim/transit', 'sim/transit.js', 'sim/vehicles', 'world/bridges', 'world/embankments', 'world/water', 'world/water.js', 'sim/carriages', 'sim/carriages.js', 'sim/scooter', 'sim/scooter.js']) walk(fileURLToPath(new URL(`../src/${p}`, import.meta.url)));
    expect(files.length).toBeGreaterThan(50);
    for (const f of files) {
      // (a type of tram is called «Невский»)
      const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '').replace('71-932 «Невский»', '');
      expect(code.match(/невск|'(большая |малая )?нева'|фонтанк|мойк|грибоед|крюков|дворцов|литейн|петрогр|петербург|троицк|благовещ|биржев|васильевск|москв|тверск|арбат|яуз/i)?.[0], f).toBe(undefined);
      expect(/from '[^']*cities\/(spb|msk)/.test(code), f).toBe(false);
    }
  });
});

describe('banks and bridges', () => {
  it('the river, the Yauza and the canal stand in granite with a granite parapet', () => {
    for (const n of ['Москва', 'Москва-река', 'Яуза', 'Водоотводный канал']) {
      expect(classifyBank(n, 'river', 0, 0, false)).toEqual({ wall: WALL.NEVA, rail: RAIL.NONE, parapet: true });
    }
    expect(classifyBank('Патриарший пруд', 'pond', 0, 0, false).wall).toBe(WALL.SLOPE);
    expect(classifyBank('Нева', 'river', 0, 0, false).parapet).toBe(false);
    expect(isBeach('Москва', 'river', 0, 0)).toBe(false);
  });
  it('no span of a river bridge opens', () => {
    for (const n of ['Большой Каменный мост', 'Большой Москворецкий мост', 'Большой Устьинский мост', undefined]) {
      const st = bridgeStyle({ n, k: 'road', L: 400, wt: 1 }, 'Москва', 105, 40);
      expect(st.draw).toBe(-1);
      expect(st.leaves).toBe(0);
      expect(st.lamp).toBe(0);
    }
    expect(bridgeStyle({ n: 'Большой Москворецкий мост', k: 'road', L: 554, wt: 1 }, 'Москва', 95, 40)).toMatchObject({ type: BRIDGE.NEVA, struct: STRUCT.STONE, rail: RAIL.NONE });
    expect(bridgeStyle({ k: 'road', L: 60 }, undefined, 0, 20).type).toBe(BRIDGE.DRY);
  });
  it('a rim of ice in winter, never a closed river', () => {
    expect(iceForDay(200)).toBe(0);
    expect(iceForDay(15)).toBeGreaterThan(0.1);
    expect(iceForDay(15)).toBeLessThanOrEqual(0.3);
  });
});

describe('transport', () => {
  it('buses are blue, nine of ten electric; two types of tram', () => {
    const n = {};
    for (let k = 0; k < 1000; k++) {
      for (const mode of ['bus', 'tram']) {
        const m = MODELS[pickModel(mode, 'м1', (k + 0.5) / 1000)];
        expect(m.mode).toBe(mode);
        n[m.id] = (n[m.id] || 0) + 1;
        const l = pickLivery(m, () => (k + 0.5) / 1000);
        if (mode === 'bus') {
          expect(l.c1).toBe(0x0181c5);
          expect(l.livery).toBe(m.electric ? LIVERY.RIBBON_E : LIVERY.RIBBON);
        } else expect(l.livery).toBe(LIVERY.TRAM_SKIRT);
      }
    }
    expect(n.ebus / 1000).toBeGreaterThan(0.85);
    expect(n.ebus / 1000).toBeLessThan(0.98);
    expect(Object.keys(n).sort()).toEqual(['ebus', 'liaz5292', 'liaz6213', 'lvenok', 'vityaz']);
    expect(n.vityaz / 1000).toBeCloseTo(460 / 600, 1);
  });
  it('main lines run every 5-7 minutes, night lines at night only', () => {
    const r = (ref, type = 'bus') => ({ id: 7, ref, type, graph: type === 'tram' ? 'tram' : 'streets' });
    expect(peakHeadway(r('м1'))).toBeGreaterThanOrEqual(5 * 60);
    expect(peakHeadway(r('м1'))).toBeLessThanOrEqual(7 * 60);
    expect(peakHeadway(r('Т1', 'tram'))).toBeLessThanOrEqual(8 * 60);
    expect(serviceAt(3, r('н1'))).toBe(1);
    expect(serviceAt(3, r('м1'))).toBe(0);
    expect(serviceAt(12, r('н1'))).toBe(0);
    expect(headwayAt(r('н1'), 3, 1, 1)).toBeLessThan(Infinity);
  });
  it('car plates: 77 to 799, and the region round the city', () => {
    const { regions } = theCity().plates;
    const share = (l) => regions.filter((c) => l.includes(c)).length / regions.length;
    expect(share(['77', '97', '99', '177', '197', '199', '777', '797', '799'])).toBeCloseTo(0.62, 2);
    expect(share(['50', '90', '150', '190', '250', '550', '750', '790'])).toBeCloseTo(0.26, 2);
    expect(regions).not.toContain('78');
  });
  it('scooters from April to November', () => {
    expect(inSeason(100)).toBe(true);
    expect(inSeason(320)).toBe(true);
    expect(inSeason(20)).toBe(false);
  });
});

describe('signs', () => {
  const M = defaultMetrics();
  const F = () => new Frame([0, 0, 0], [1, 0, 0], [0, 0, 1]);
  it('numbers of the map with the parts of a plot', async () => {
    expect(parseAddress('Тверская улица, 12с1')).toMatchObject({ number: '12', stroenie: '1' });
    expect(parseAddress('Мясницкая улица, 24/7 с3')).toMatchObject({ number: '24/7', stroenie: '3' });
    expect(parseAddress('улица Покровка, 5к2 стр4')).toMatchObject({ number: '5', korpus: '2', stroenie: '4' });
    expect(parseAddress('улица Ильинка, 3/8 c5')).toMatchObject({ number: '3/8', stroenie: '5' });
    expect(parseAddress('улица Варварка, 14 с1-2')).toMatchObject({ number: '14', stroenie: '1-2' });
    expect(parseAddress('Арбат, вл7')).toMatchObject({ number: '7' });
    expect(parseAddress('Арбат, 10А')).toMatchObject({ number: '10А' });
    expect((await inSpb(() => parseAddress('Садовая улица, 50Б литЯ')))).toMatchObject({ number: '50Б', litera: 'Я' });
  });
  it('old houses carry the figured pair, new ones the bar; never a type of Petersburg', () => {
    const n = {};
    for (let k = 0; k < 2000; k++) {
      for (const [w, h] of [['old', { tier: 'C', yr: 1890 }], ['new', { tier: 'C', yr: 1998 }], ['show', { tier: 'P', yr: 1998 }], ['style', { tier: 'C', historic: true }]]) {
        const t = theCity().signage.plate(rng('msk', w, k), h);
        n[w + t] = (n[w + t] || 0) + 1;
      }
    }
    expect(Object.keys(n).every((k) => /M[AB]$/.test(k))).toBe(true);
    expect(n.oldMA / 2000).toBeGreaterThan(0.85);
    expect(n.styleMA / 2000).toBeGreaterThan(0.85);
    expect(n.showMA / 2000).toBeGreaterThan(0.85);
    expect(n.newMB / 2000).toBeGreaterThan(0.8);
  });
  it('the pair MA: sizes of the document, letters lit at night, the size known before it is drawn', () => {
    for (const [name, number, sub] of [['Пятницкая улица', '27', ''], ['1-я Тверская-Ямская улица', '28/34', ''], ['улица Арбат', '4', 'стр. 1'], ['Большой Златоустинский переулок', '', '']]) {
      const o = { street: splitStreetName(name), number, sub };
      const bw = new BodyWriter();
      const gw = new GlyphWriter(M);
      const h = drawPlateMA(bw, gw, M, F(), o);
      const s = plateSize('MA', M, o);
      expect(h).toBeCloseTo(s.h, 5);
      const { bounds } = bw.data();
      expect(bounds[3] - bounds[0]).toBeLessThanOrEqual(s.w + 1e-4);
      expect(bounds[4]).toBeLessThanOrEqual(s.h + 1e-4);
      expect(bounds[1]).toBeGreaterThanOrEqual(-1e-6);
      expect(gw.count).toBeGreaterThan(o.street.name.replace(/ /g, '').length);
    }
    // ПЯТНИЦКАЯ 0.90, 1-Я ТВЕРСКАЯ-ЯМСКАЯ 1.50 (+-15 %)
    expect(plateSize('MA', M, { street: splitStreetName('Пятницкая улица'), number: '27' }).w).toBeCloseTo(0.9, 1);
    expect(plateSize('MA', M, { street: splitStreetName('1-я Тверская-Ямская улица'), number: '27' }).w).toBeCloseTo(1.5, 1);
  });
  it('the belly hangs inside the plate', () => {
    for (const p of bellyOutline(0.9, 0.4)) {
      expect(Math.abs(p[0])).toBeLessThanOrEqual(0.45 + 1e-9);
      expect(p[1]).toBeGreaterThanOrEqual(-1e-9);
      expect(p[1]).toBeLessThanOrEqual(0.37 + 1e-9);
    }
  });
  it('the bar MB: the size known before it is drawn', () => {
    const o = { street: splitStreetName('Новинский бульвар'), number: '13', sub: 'стр. 2' };
    const bw = new BodyWriter();
    const gw = new GlyphWriter(M);
    expect(drawPlateMB(bw, gw, M, F(), o)).toBeCloseTo(plateSize('MB', M, o).h, 5);
    const { bounds } = bw.data();
    expect(bounds[3] - bounds[0]).toBeCloseTo(plateSize('MB', M, o).w, 3);
    expect(LIT.NIGHT).toBe(1);
  });
  it('no plate hangs behind a drainpipe', () => {
    // (a tile of houses with pipes, told by the rules of Moscow)
    const tile = JSON.parse(gunzipSync(readFileSync(new URL('../public/data/spb/chunks/0_-1.vwz', import.meta.url)))).tiles['3_-2'];
    const zones = facadeZones(tile);
    const { rects } = placeTile(tile, zones, { metrics: defaultMetrics(), tileSize: 250, debug: true });
    const feet = drainpipeFeet(tile, new Set(zones.walls.map((w) => w.vp)));
    expect(feet.length).toBeGreaterThan(10);
    const plates = rects.filter((r) => r.k === 'plate');
    expect(plates.length).toBeGreaterThan(5);
    for (const r of plates) {
      const w = zones.walls[r.wi];
      for (const p of feet) {
        if (p.vp !== w.vp || p.nx * w.normal[0] + p.ny * w.normal[1] < 0.9) continue;
        const u = (p.x - w.a[0]) * w.dir[0] + (p.y - w.a[1]) * w.dir[1];
        const d = (p.x - w.a[0]) * w.normal[0] + (p.y - w.a[1]) * w.normal[1];
        if (Math.abs(d) < 1) expect(u > r.u0 - 0.06 && u < r.u1 + 0.06, `${r.wi} ${u}`).toBe(false);
      }
    }
  });
  it('the words of the city', async () => {
    const all = [...Object.values(theCity().signage.words).flat(), ...Object.values(theCity().signage.chains).flat()].join(' ').toLowerCase();
    expect(all).not.toMatch(/шаверм|кура |парадн|буше|пышк|петербург/);
    expect(wordsFor('amenity:fast_food')).toContain('ШАУРМА');
    expect(await inSpb(() => wordsFor('amenity:fast_food'))).toContain('ШАВЕРМА');
    expect(theCity().signage.stair).toBe('Подъезд');
  });
});
