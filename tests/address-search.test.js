/**
 * The search on the map (src/ui/addressSearch.js) and its index: `public/data/spb/addresses.vwz` must be what
 * scripts/addresses.mjs makes of the baked chunks today.
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { AddressIndex, houseKey, houseParts, houseScore, nameScore, streetKey, words } from '../src/ui/addressSearch.js';
import { buildIndex } from '../scripts/addresses.mjs';
import { cityModule, useCity } from '../src/cities/index.js';
import { shortAddress, splitStreetName, tidyAddress } from '../src/ui/text.js';

const DIR = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const FILE = `${DIR}addresses.vwz`;
const have = existsSync(`${DIR}manifest.json`);

describe('words and numbers', () => {
  it('brings the spellings of a street to one key', () => {
    expect(streetKey('набережная Обводного Канала')).toBe(streetKey('набережная Обводного канала'));
    expect(streetKey('Глухоозёрское шоссе')).toBe(streetKey('Глухоозерское шоссе'));
    expect(streetKey('13-я линии В.О.')).toBe(streetKey('13-я линия В.О.'));
    expect(streetKey('15-я линия Васильевского острова')).toBe(streetKey('15-я линия В.О.'));
    expect(streetKey('Большой проспект П.С.')).not.toBe(streetKey('Большой проспект В.О.'));
    expect(words('пр-т Невский')).toEqual(['проспект', 'невский']);
  });
  it('brings the spellings of a house number to one key', () => {
    expect(houseKey('9 К2 лит. Б')).toBe(houseKey('9 к2 литБ'));
    expect(houseKey('д. 12, корп. 3'.replace(',', ''))).toBe(houseKey('12 к3'));
    expect(houseKey('12 стр. 1')).toBe(houseKey('12 с1'));
    expect(houseKey('5A')).toBe(houseKey('5а')); // Latin A
    expect(houseKey('9 литА')).not.toBe(houseKey('9А'));
  });
  it('fits numbers', () => {
    const score = (q, h) => houseScore(houseKey(q), houseKey(h), houseParts(houseKey(h)));
    expect(score('28', '28')).toBe(100);
    expect(score('28', '28/21')).toBeGreaterThan(80);
    expect(score('28', '28 литБ')).toBeGreaterThan(score('28', '28 к2'));
    expect(score('18', '16-18')).toBeGreaterThan(80);
    expect(score('17', '15-19')).toBeGreaterThan(70);
    expect(score('16', '15-19')).toBe(0); // the other side of the street
    expect(score('2', '28')).toBeGreaterThan(0); // still typing
    expect(score('28', '2')).toBe(0);
  });
  it('fits names in any order, cut short, with a slip', () => {
    const n = words('набережная реки Мойки');
    for (const q of ['наб. Мойки', 'мойки набережная', 'НАБ Р МОЙКИ', 'мойка']) expect(nameScore(words(q), n), q).toBeGreaterThan(0.4);
    expect(nameScore(words('наб фонтанки'), n)).toBe(0);
    expect(nameScore(words('невкий'), words('Невский проспект'))).toBeGreaterThan(0.4);
  });
  it('reads an address of Moscow: corpus and building, plots, the name of the city in front', async () => {
    expect(houseKey('104 c2')).toBe(houseKey('104 стр. 2')); // a Latin c, as OSM often has it
    expect(houseKey('вл14 с1')).toBe(houseKey('14 с1'));
    expect(words('5-й Лучевой просек')).toEqual(['5', 'лучевой', 'просек']);
    const data = { streets: [['Тверская улица', 0, 0, '13|18 к1|вл20', [0, 0, 10, 0, 10, 0]], ['1-я Тверская-Ямская улица', 500, 0, '13 с1|13 с2', [500, 0, 5, 0]]] };
    const { address } = await cityModule('msk');
    const index = new AddressIndex(data, [], address);
    for (const q of ['Москва, Тверская 13', 'г. Москва, ул. Тверская, д. 13', 'мск тверская 13', 'тверская 13']) expect(index.search(q)[0].title, q).toBe('Тверская улица, 13');
    expect(index.search('тверская 18 корп 1')[0].title).toBe('Тверская улица, 18 к1');
    expect(index.search('тверская ямская 13 строение 2')[0].title).toBe('1-я Тверская-Ямская улица, 13 с2');
    expect(index.search('тверская вл 20')[0].title).toBe('Тверская улица, вл20');
  });
  it('finds places without an address index', () => {
    const index = new AddressIndex(null, [{ id: 'isaac', name: 'Исаакиевский собор', x: 1, z: 2 }]);
    expect(index.search('исаак')[0]).toMatchObject({ kind: 'place', id: 'isaac', x: 1, z: 2 });
    expect(index.search('')).toEqual([]);
    expect(index.search('  ,. ')).toEqual([]);
  });
});

const MSK = fileURLToPath(new URL('../public/data/msk/', import.meta.url));
describe.skipIf(!existsSync(`${MSK}addresses.vwz`))('the address index of Moscow', () => {
  it('matches the baked chunks (else run: node scripts/addresses.mjs --city=msk) and finds what people type', { timeout: 120000 }, async () => {
    const data = JSON.parse(gunzipSync(readFileSync(`${MSK}addresses.vwz`)).toString('utf8'));
    expect(JSON.stringify(data) === JSON.stringify(buildIndex(MSK)), 'the chunks have changed; run: node scripts/addresses.mjs --city=msk').toBe(true);
    const index = new AddressIndex(data, [], (await cityModule('msk')).address);
    expect(index.search('Москва, Тверская 13')[0].title).toBe('Тверская улица, 13');
    expect(index.search('ильинка 4')[0].title).toBe('улица Ильинка, 4');
    expect(index.search('новый арбат 15 стр 1')[0].title).toBe('улица Новый Арбат, 15 с1');
  });
});

describe('an address in words', () => {
  it('is written the way of its city', async () => {
    expect(tidyAddress('Невский проспект, 18-20 к2 литБ')).toBe('Невский проспект, 18–20 к2, литера Б');
    try {
      await useCity('msk');
      expect(tidyAddress('Тверская улица, 13')).toBe('Тверская улица, 13');
      expect(tidyAddress('Ленинградское шоссе, 112 к2 с3')).toBe('Ленинградское шоссе, 112, корп. 2, стр. 3');
      expect(tidyAddress('Ленинградское шоссе, 108 c2')).toBe('Ленинградское шоссе, 108, стр. 2');
      expect(tidyAddress('1-я улица 8 Марта, вл14А с1')).toBe('1-я улица 8 Марта, вл. 14А, стр. 1');
      expect(shortAddress('проспект Мира, 119с355')).toBe('пр. Мира, 119, стр. 355');
    } finally {
      await useCity('spb');
    }
    expect(splitStreetName('5-й Лучевой просек')).toEqual({ name: '5-й Лучевой', type: 'просек' });
  });
});

describe.skipIf(!have)('the address index of Saint Petersburg', () => {
  const data = existsSync(FILE) ? JSON.parse(gunzipSync(readFileSync(FILE)).toString('utf8')) : null;

  it('matches the baked chunks (else run: node scripts/addresses.mjs)', { timeout: 120000 }, () => {
    expect(data, 'run: node scripts/addresses.mjs').not.toBe(null);
    const now = buildIndex(DIR);
    expect(data.addresses, 'run: node scripts/addresses.mjs').toBe(now.addresses);
    expect(JSON.stringify(data) === JSON.stringify(now), 'the chunks have changed; run: node scripts/addresses.mjs').toBe(true);
    expect(statSync(FILE).size).toBeLessThan(250 * 1024);
  });

  it('finds what people type', () => {
    const index = new AddressIndex(data, [{ id: 'kazan', name: 'Казанский собор', x: 520, z: 500 }]);
    const first = (q) => (index.search(q)[0] || {}).title;
    for (const q of ['Невский 28', 'невский пр. 28', '28 Невский проспект', 'пр-т Невский, д. 28', 'на Невском 28']) expect(first(q), q).toBe('Невский проспект, 28');
    for (const q of ['наб. Мойки 12', 'Мойки 12 набережная', 'набережная реки мойки, 12', 'мойка 12']) expect(first(q), q).toBe('набережная реки Мойки, 12');
    for (const q of ['Большая Морская, 47', 'б. морская 47', 'морская большая ул 47']) expect(first(q), q).toBe('Большая Морская улица, 47');
    expect(first('кан. грибоедова 2')).toBe('набережная канала Грибоедова, 2');
    expect(first('7 линия 34')).toBe('7-я линия В.О., 34');
    expect(first('Большой пр. П.С. 18')).toBe('Большой проспект П.С., 18');
    expect(first('казанский собор')).toBe('Казанский собор');
    expect(first('невский')).toBe('Невский проспект');
    // no such house: the street is offered, and says so
    expect(index.search('Невский 999')[0]).toMatchObject({ kind: 'street', title: 'Невский проспект', sub: 'дома 999 в данных нет' });
    // one line for a house, not one for each litera
    expect(new Set(index.search('Литейный 60').map((h) => h.title)).size).toBe(index.search('Литейный 60').length);
    expect(index.search('Невский 28')[0].x).toBeCloseTo(559, -1); // the Singer House, on the front
  });
});
