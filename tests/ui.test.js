import { describe, it, expect } from 'vitest';
import {
  NBSP,
  STYLE_NAMES,
  STYLE_SHORT,
  fmtClock,
  fmtDate,
  fmtNum,
  fmtDist,
  dayOfYear,
  monthDay,
  plural,
  compassPoint,
  splitStreetName,
  shortAddress,
  tidyAddress,
  isDocumented,
  factCertainty,
  buildingLabel,
  buildingCard,
  architects,
  placeGroup,
  placeFacts,
  PLACE_GROUPS,
  keyName,
  keyNames,
  fmtTemp,
  windName,
} from '../src/ui/text.js';
import { edgePoint, indexTileData, pickBuilding, WorldInfo } from '../src/ui/worldInfo.js';
import { toScreen, toWorld, MapData, drawPlaces } from '../src/ui/mapData.js';
import { weatherLine } from '../src/ui/panels/time.js';

describe('ui/text: numbers, dates, keys', () => {
  it('formats the clock and the date', () => {
    expect(fmtClock(13.5)).toBe('13:30');
    expect(fmtClock(0)).toBe('00:00');
    expect(fmtClock(23.9999)).toBe('23:59');
    expect(fmtClock(24)).toBe('00:00');
    expect(fmtClock(-1)).toBe('23:00');
    expect(fmtDate(172)).toBe(`21${NBSP}июня`);
    expect(fmtDate(1)).toBe(`1${NBSP}января`);
    expect(fmtDate(365)).toBe(`31${NBSP}декабря`);
  });

  it('converts between a day of the year and a calendar day', () => {
    for (const d of [1, 31, 32, 59, 60, 172, 355, 365]) {
      const md = monthDay(d);
      expect(dayOfYear(md.month, md.day)).toBe(d);
    }
    expect(dayOfYear(5, 21)).toBe(172);
  });

  it('formats numbers the Russian way', () => {
    expect(fmtNum(1.5, 1)).toBe('1,5');
    expect(fmtNum(12345.6, 1)).toBe(`12${NBSP}345,6`);
    expect(fmtNum(-3)).toBe('−3');
    expect(fmtNum(-0.2)).toBe('0');
    expect(fmtNum(NaN)).toBe('—');
    expect(fmtDist(847)).toBe(`850${NBSP}м`);
    expect(fmtDist(1234)).toBe(`1,2${NBSP}км`);
    expect(fmtDist(12345)).toBe(`12${NBSP}км`);
  });

  it('chooses plural forms', () => {
    const f = (n) => plural(n, 'этаж', 'этажа', 'этажей');
    expect([1, 2, 5, 11, 12, 21, 22, 25, 111].map(f)).toEqual(['этаж', 'этажа', 'этажей', 'этажей', 'этажей', 'этаж', 'этажа', 'этажей', 'этажей']);
  });

  it('names compass points and keys', () => {
    expect(compassPoint(0)).toBe('С');
    expect(compassPoint(118)).toBe('ЮВ');
    expect(compassPoint(359)).toBe('С');
    expect(compassPoint(-90)).toBe('З');
    expect(compassPoint(225, true)).toBe('юго-запад');
    expect(keyName('KeyW')).toBe('W');
    expect(keyName('Space')).toBe('Пробел');
    expect(keyName('Digit3')).toBe('3');
    expect(keyNames(['ShiftLeft', 'ShiftRight'])).toEqual(['Shift']);
  });

  it('reports the weather like a forecast does', () => {
    expect(fmtTemp(12.4)).toBe('+12°');
    expect(fmtTemp(-3)).toBe('−3°');
    expect(fmtTemp(0.3)).toBe('0°');
    expect(fmtTemp(-0.4)).toBe('0°');
    expect(fmtTemp(NaN)).toBe('');
    expect(windName(270)).toBe('западный');
    expect(windName(200)).toBe('южный');
    expect(windName(-45)).toBe('северо-западный');
    expect(weatherLine(null)).toBe('');
    expect(weatherLine({ label: 'Пасмурно', temperature: 11.6, windFrom: 250, windSpeed: 4.2, visibility: 9000 })).toBe(
      `Пасмурно · +12° · ветер западный, 4${NBSP}м/с`,
    );
    expect(weatherLine({ label: 'Туман', temperature: 2, windFrom: 0, windSpeed: 0.3, visibility: 430 })).toBe(
      `Туман · +2° · безветрие · видимость 450${NBSP}м`,
    );
  });
});

describe('ui/text: streets and addresses', () => {
  it('splits a street name like the plates of the city', () => {
    expect(splitStreetName('Невский проспект')).toEqual({ name: 'Невский', type: 'проспект' });
    expect(splitStreetName('набережная реки Мойки')).toEqual({ name: 'реки Мойки', type: 'набережная' });
    expect(splitStreetName('улица Рубинштейна')).toEqual({ name: 'Рубинштейна', type: 'улица' });
    expect(splitStreetName('7-я линия В.О.')).toEqual({ name: '7-я линия', type: 'В.О.' });
    expect(splitStreetName('Фонтанка')).toEqual({ name: 'Фонтанка', type: '' });
    expect(splitStreetName('')).toEqual({ name: '', type: '' });
  });

  it('shortens and tidies addresses', () => {
    expect(shortAddress('Невский проспект, 28')).toBe('Невский пр., 28');
    expect(shortAddress('набережная канала Грибоедова, 18-20')).toBe('наб. кан. Грибоедова, 18–20');
    // a word that merely contains a type word stays whole
    expect(shortAddress('Улицкая улица, 1')).toBe('Улицкая ул., 1');
    expect(tidyAddress('улица Рубинштейна, 7 литБ')).toBe('улица Рубинштейна, 7, литера Б');
    expect(tidyAddress('Литейный проспект, 5')).toBe('Литейный проспект, 5');
  });
});

describe('ui/text: what is said about a building', () => {
  it('has a Russian name for each of the 14 style classes', () => {
    const classes = [
      'petrine_baroque', 'baroque', 'classicism', 'eclectic', 'brick_style', 'art_nouveau', 'neoclassical_revival',
      'constructivism', 'stalinist', 'khrushchev', 'soviet_modernism', 'contemporary', 'industrial', 'utility',
    ];
    expect(Object.keys(STYLE_NAMES).sort()).toEqual(classes.slice().sort());
    for (const c of classes) {
      expect(STYLE_NAMES[c]).toMatch(/[а-я]/);
      expect(STYLE_SHORT[c]).toMatch(/[а-я]/);
    }
  });

  it('words the year and style of an ordinary house as an estimate', () => {
    const b = { id: 1, ad: 'улица Рубинштейна, 20', yr: 1901, ar: 'eclectic', k: 'apartments', lv: 5, h: 25 };
    expect(isDocumented(b)).toBe(false);
    const label = buildingLabel(b);
    expect(label.title).toBe('Улица Рубинштейна, 20');
    expect(label.sub).toContain(`≈${NBSP}1901`);
    expect(label.sub).toContain('вероятно, эклектика');
    const card = buildingCard(b);
    const rows = Object.fromEntries(card.rows);
    expect(rows['Год постройки']).toMatch(/^около 1901/);
    expect(rows['Стиль']).toBe('вероятно, эклектика');
    expect(rows['Этажей']).toBe('5');
    expect(card.note).toMatch(/неточност/);
  });

  it('states the facts of a named building plainly', () => {
    const b = { id: 2, n: 'Дом Мурузи', ad: 'Литейный проспект, 24', yr: 1877, ar: 'eclectic', k: 'apartments', lv: 5, h: 26 };
    expect(isDocumented(b)).toBe(true);
    const label = buildingLabel(b);
    expect(label.title).toBe('Дом Мурузи');
    expect(label.sub).toBe('Литейный пр., 24 · 1877 · эклектика');
    const rows = Object.fromEntries(buildingCard(b).rows);
    expect(rows['Год постройки']).toBe('1877');
    expect(rows['Стиль']).toBe('эклектика');
    expect(rows['Адрес']).toBe('Литейный проспект, 24');
  });

  it('names the architects the data gives', () => {
    expect(architects('Г. М. Барч; А. И. Лидериц;  П. И. Габерцетель ')).toEqual(['Г. М. Барч', 'А. И. Лидериц', 'П. И. Габерцетель']);
    expect(architects(undefined)).toEqual([]);
    const one = Object.fromEntries(buildingCard({ id: 4, n: 'Дом Лидваля', yr: 1904, ys: 2, ar: 'art_nouveau', arc: 'Ф. И. Лидваль' }).rows);
    expect(one['Архитектор']).toBe('Ф. И. Лидваль');
    const two = Object.fromEntries(buildingCard({ id: 5, n: 'Дом', arc: 'В. О. Мунц; Л. Е. Асс' }).rows);
    expect(two['Архитекторы']).toBe('В. О. Мунц, Л. Е. Асс');
    expect(buildingCard({ id: 6, n: 'Дом' }).rows.some((r) => /Архитектор/.test(r[0]))).toBe(false);
  });

  it('words each fact by its source code (ys, as) when the tile has one', () => {
    const house = { id: 5, ad: 'улица Рубинштейна, 20', k: 'apartments', lv: 4, h: 18 };
    // a heritage-list year (ys 2) and a style derived from it (as 3) outside 1898..1917: both plain
    const heritage = { ...house, yr: 1834, ys: 2, ar: 'classicism', as: 3 };
    expect(factCertainty(heritage)).toEqual({ year: 'exact', style: 'sure' });
    expect(buildingLabel(heritage).sub).toBe('1834 · классицизм');
    let card = buildingCard(heritage);
    expect(Object.fromEntries(card.rows)['Год постройки']).toBe('1834');
    expect(Object.fromEntries(card.rows)['Стиль']).toBe('классицизм');
    expect(card.kicker).toContain('XIX');
    expect(card.note).not.toMatch(/неточност/);
    // a housing-register year (ys 5) is approximate, and so is the style derived from it
    const gkh = { ...house, yr: 1901, ys: 5, ar: 'eclectic', as: 3 };
    expect(buildingLabel(gkh).sub).toBe(`≈${NBSP}1901 · вероятно, эклектика`);
    card = buildingCard(gkh);
    expect(Object.fromEntries(card.rows)['Год постройки']).toBe('около 1901 (по реестру жилого фонда)');
    expect(card.note).toMatch(/реестра жилого фонда/);
    expect(card.note).toMatch(/неточност/);
    expect(card.kicker).toBe('Здание');
    // an exact year of 1898..1917: the year is plain, the style drawn from it is not
    const draw = { ...house, yr: 1905, ys: 4, ar: 'art_nouveau', as: 3 };
    expect(buildingLabel(draw).sub).toBe('1905 · вероятно, модерн');
    expect(buildingCard(draw).note).toMatch(/1898/);
    // a style from a tag or a register is plain even without a year; an estimate is not, even on a named house
    expect(buildingLabel({ ...house, ar: 'art_nouveau', as: 2 }).sub).toBe('модерн');
    expect(buildingLabel({ ...house, n: 'Дом Пертовой', ar: 'eclectic', as: 4 }).sub).toContain('вероятно, эклектика');
    expect(buildingCard({ ...house, ar: 'eclectic', as: 4 }).note).toMatch(/соседней застройке/);
    // an approximate dating of the heritage list (ys 6) on a named house
    const named = { ...house, n: 'Дом Пертовой', yr: 1820, ys: 6, ar: 'classicism', as: 2 };
    expect(buildingLabel(named).sub).toContain(`≈${NBSP}1820 · классицизм`);
    expect(Object.fromEntries(buildingCard(named).rows)['Год постройки']).toBe('около 1820 (по реестру памятников)');
    // unknown codes (tiles baked before them) read as before
    expect(factCertainty({ ...house, yr: 1901, ar: 'eclectic' })).toEqual({ year: 'approx', style: 'likely' });
    expect(factCertainty({ ...house, n: 'Дом', yr: 1901, ar: 'eclectic' })).toEqual({ year: 'exact', style: 'sure' });
    expect(factCertainty({ ...house, yr: 1901, ys: 99 })).toEqual({ year: 'approx', style: null });
  });

  it('copes with a building the data knows nothing about', () => {
    const label = buildingLabel({ id: 3, k: 'yes' });
    expect(label.title.length).toBeGreaterThan(0);
    const card = buildingCard({ id: 3, k: 'yes' });
    expect(card.title.length).toBeGreaterThan(0);
    expect(card.note).toMatch(/почти ничего/);
    // a utility building is a type, not a guess about a style
    expect(buildingLabel({ id: 4, ar: 'utility', k: 'garage' }).sub).not.toContain('вероятно');
  });
});

describe('ui/text: places', () => {
  it('groups landmarks by their names', () => {
    const g = (name) => placeGroup({ name });
    expect(g('Зимний дворец')).toBe('ensemble');
    expect(g('Исаакиевский собор')).toBe('church');
    expect(g('Аничков мост')).toBe('bridge');
    expect(g('Медный всадник')).toBe('monument');
    expect(g('Памятник Николаю I')).toBe('monument');
    expect(g('Летний сад')).toBe('garden');
    expect(g('Мариинский театр')).toBe('museum');
    expect(g('Стрелка Васильевского острова: Биржа и Ростральные колонны')).toBe('ensemble');
    expect(g('Нечто')).toBe('other');
    expect(placeGroup({ name: 'Нечто', group: 'church' })).toBe('church');
    const keys = PLACE_GROUPS.map((x) => x[0]);
    for (const name of ['Зимний дворец', 'Нечто']) expect(keys).toContain(g(name));
  });

  it('labels the facts of a card so that a sculptor is not an architect', () => {
    expect(placeFacts({ year: '1754–1762', architect: 'Бартоломео Франческо Растрелли', style: 'елизаветинское барокко', group: 'ensemble' })).toEqual([
      ['Годы', '1754–1762'],
      ['Архитектор', 'Бартоломео Франческо Растрелли'],
      ['Стиль', 'елизаветинское барокко'],
    ]);
    expect(placeFacts({ year: '1801', architect: 'Михаил Козловский', style: 'классицизм', group: 'monument' }).map((r) => r[0])).toEqual(['Год', 'Автор', 'Стиль']);
    expect(placeFacts({ year: 'заложен в 1704', architect: 'Иван Матвеев, Ян Роозен', style: 'регулярный сад', group: 'garden' }).map((r) => r[0])).toEqual(['История', 'Архитекторы', 'Тип']);
    expect(placeFacts({ year: '1956–1962', architect: '—', style: 'стальная решётчатая башня' }).map((r) => r[0])).toEqual(['Годы', 'Тип']);
    const who = (architect, group) => placeFacts({ architect, group })[0][0];
    expect(who('скульптор Павел Соколов', 'bridge')).toBe('Автор');
    expect(who('постаменты и установка — Леонтий Бенуа', 'monument')).toBe('Автор');
    expect(who('инженеры Иван Бутац и Александр Редер; скульптор Пётр Клодт', 'bridge')).toBe('Авторы');
    expect(who('Доменико Трезини и другие', 'church')).toBe('Архитекторы');
    expect(who('Карл Росси', 'museum')).toBe('Архитектор');
    expect(placeFacts({})).toEqual([]);
  });
});

/* A hand-made tile at the origin: one house 10 x 10 m, 20 m tall, 30 m north of the origin; a street along
   the x axis; a pond in the east. Tile coordinates are centimetres from the south-west corner (east, north). */
const TILE = {
  buildings: [
    { id: 7, k: 'apartments', h: 20, lv: 5, ad: 'Тестовая улица, 1', yr: 1890, ys: 2, ar: 'eclectic', as: 3, p: [[2000, 3000, 3000, 3000, 3000, 4000, 2000, 4000]] },
    { id: 8, k: 'church', h: 30, n: 'Тестовый собор', p: [[6000, 3000, 7000, 3000, 7000, 4000, 6000, 4000]] },
    { id: 9, k: 'yes', h: 5, p: [[0, 0, 100, 0]] }, // degenerate: skipped
  ],
  ways: [
    { n: 'Тестовая улица', k: 'residential', w: 8, pl: [0, 1000, 25000, 1000] },
    { k: 'service', w: 3, pl: [0, 0, 100, 100] }, // unnamed: skipped
  ],
  water: [{ n: 'Тестовый пруд', k: 'pond', p: [[15000, 15000, 20000, 15000, 20000, 20000, 15000, 20000]] }],
};

describe('ui/worldInfo: the index of a tile', () => {
  const places = [{ id: 'test-cathedral', name: 'Тестовый собор', label: 'Собор', x: 1000, z: 1000 }];
  const idx = indexTileData(TILE, 0, 0, places);

  it('converts tile centimetres to world metres (north is −z)', () => {
    expect(idx.buildings).toHaveLength(2);
    const b = idx.buildings[0];
    expect([b.minX, b.maxX, b.minZ, b.maxZ]).toEqual([20, 30, -40, -30]);
    expect([b.yr, b.ys, b.ar, b.as]).toEqual([1890, 2, 'eclectic', 3]);
    expect(idx.buildings[1].ys).toBeUndefined();          // missing = unknown
    expect(idx.ways).toHaveLength(1);
    expect(Array.from(idx.ways[0].pts)).toEqual([0, -10, 250, -10]);
    expect(idx.water).toHaveLength(1);
  });

  it('a carriageway without a name takes that of its bridge', () => {
    const pl = [0, 1000, 25000, 1000];
    const t = { bridges: [{ id: 3, n: 'Тестовый мост' }, { id: 4 }], ways: [
      { k: 'secondary', br: 3, pl }, { n: 'Своя улица', k: 'primary', br: 3, pl }, { k: 'footway', br: 3, pl }, { k: 'primary', br: 4, pl }, { k: 'primary', pl },
    ] };
    expect(indexTileData(t, 0, 0, []).ways.map((w) => w.name)).toEqual(['Тестовый мост', 'Своя улица']);
  });

  it('links a building to a place by name or by position', () => {
    expect(idx.buildings[0].landmark).toBe(null);
    expect(idx.buildings[1].landmark).toBe('test-cathedral');
    const byPos = indexTileData(TILE, 0, 0, [{ id: 'p', name: 'Другое', label: 'Другое', x: 25, z: -35 }]);
    expect(byPos.buildings[0].landmark).toBe('p');
  });

  it('links by the osm ids of a card first, then by the point, then by the name', () => {
    const named = { id: 'named', name: 'Тестовый собор', label: 'Собор', x: 1000, z: 1000 };
    const pointed = { id: 'pointed', name: 'Другое', label: 'Другое', x: 65, z: -35 };
    // the point inside the outline beats a place of the same name listed earlier
    expect(indexTileData(TILE, 0, 0, [named, pointed]).buildings[1].landmark).toBe('pointed');
    // a card's osm list beats both, and links a twin that has neither the name nor the point
    const listed = { id: 'listed', name: 'Склады', label: 'Склады', x: 5000, z: 5000, osm: [8, 7] };
    const idx = indexTileData(TILE, 0, 0, [named, pointed, listed]);
    expect(idx.buildings.map((b) => b.landmark)).toEqual(['listed', 'listed']);
    // a far place (beyond the city) links nothing, whatever its name or point
    const far = { ...pointed, id: 'far', far: true };
    expect(indexTileData(TILE, 0, 0, [far]).buildings[1].landmark).toBe(null);
    expect(indexTileData(TILE, 0, 0, [{ ...named, far: true }]).buildings[1].landmark).toBe(null);
  });

  it('keeps the architects of a building', () => {
    const t = { buildings: [{ ...TILE.buildings[0], arc: 'Ф. И. Лидваль' }] };
    expect(indexTileData(t, 0, 0).buildings[0].arc).toBe('Ф. И. Лидваль');
  });

  it('finds the building a ray looks at', () => {
    // from the street, looking north (−z) and slightly up: the south wall of the house, 20 m away
    const hit = pickBuilding([idx], 25, 1.7, -10, 0, 0.05, -0.99875, 150);
    expect(hit.building.id).toBe(7);
    expect(hit.dist).toBeCloseTo(20 / 0.99875, 2);
    // looking the other way: nothing
    expect(pickBuilding([idx], 25, 1.7, -10, 0, 0, 1, 150)).toBe(null);
    // looking over the roof: nothing
    expect(pickBuilding([idx], 25, 1.7, -10, 0, 0.8, -0.6, 150)).toBe(null);
    // too far
    expect(pickBuilding([idx], 25, 1.7, -10, 0, 0, -1, 15)).toBe(null);
    // from the air, straight down onto the roof
    const top = pickBuilding([idx], 25, 100, -35, 0, -1, 0, 300);
    expect(top.building.id).toBe(7);
    expect(top.dist).toBeCloseTo(80, 5);
    // the ground ends the ray before a house behind the point it looks at
    expect(pickBuilding([idx], 25, 1.7, -10, 0, -0.5, -0.866, 150)).toBe(null);
  });
});

function fakeCtx(overrides = {}) {
  const listeners = new Map();
  const tile = { key: '0_0', bounds: { minX: 0, maxX: 250, minZ: -250, maxZ: 0 }, origin: { x: 0, z: 0 }, bytes: new Uint8Array(1), data: TILE };
  return {
    events: {
      on(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
        return () => {};
      },
      emit(type, payload) {
        for (const fn of listeners.get(type) || []) fn(payload);
      },
    },
    city: {
      id: 'test',
      tileSize: 250,
      landmarks: [{ id: 'a', name: 'Собор', x: 65, z: -35, lat: 0, lon: 0 }],
      manifest: { devScene: true, chunks: [] },
      bounds: { minE: 0, maxE: 250, minN: 0, maxN: 250 },
      error: null,
      toWorld: () => ({ x: 0, z: 0 }),
      inBounds: () => true,
      landmarkPose: (id) => (id === 'a' ? { x: 1, z: 2, alt: 90, yaw: 0, pitch: 0 } : null),
    },
    world: { tiles: { forEach: (fn) => fn(tile), getByKey: () => tile } },
    ...overrides,
  };
}

describe('ui/worldInfo: queries around the player', () => {
  it('lists the places of the manifest and survives a city without cards', async () => {
    const info = new WorldInfo(fakeCtx());
    expect(info.places.map((p) => p.id)).toEqual(['a']);
    expect(info.places[0].group).toBe('church');
    await info.loadInfo(); // devScene: no request is made
    expect(info.infoLoaded).toBe(true);
    expect(info.placePose('a')).toEqual({ x: 1, z: 2, alt: 90, yaw: 0, pitch: 0 });
    expect(info.placePose('nope')).toBe(null);
  });

  it('names the street under the player, then the water, then nothing', () => {
    const info = new WorldInfo(fakeCtx());
    expect(info.streetAt(50, -12)).toBe(null); // nothing indexed yet
    expect(info.ensure(50, -12, 200, 4)).toBe(0);
    expect(info.streetAt(50, -12)).toMatchObject({ name: 'Тестовая улица', kind: 'street', dist: 0 });
    expect(info.streetAt(50, -40).dist).toBeCloseTo(26, 5); // 30 m from the axis, 4 m of it roadway
    expect(info.streetAt(175, -175)).toMatchObject({ name: 'Тестовый пруд', kind: 'water' });
    expect(info.streetAt(100, -120)).toBe(null);
  });

  it('picks buildings through the index and marks landmarks', () => {
    const info = new WorldInfo(fakeCtx());
    info.ensure(25, -10, 200, 4);
    const hit = info.pick({ x: 65, y: 1.7, z: -10 }, { x: 0, y: 0, z: -1 }, 150);
    expect(hit.building.id).toBe(8);
    expect(hit.building.landmark).toBe('a');
  });

  it('hints a place that is near or in the centre of the view', () => {
    const info = new WorldInfo(fakeCtx());
    const eye = { x: 65, y: 1.7, z: 0 };
    expect(info.hintPlace(eye, { x: 0, y: 0, z: 1 }, 60).place.id).toBe('a'); // 35 m away: near, whatever the view
    const far = { x: 65, y: 1.7, z: 165 };
    expect(info.hintPlace(far, { x: 0, y: 0, z: 1 }, 60)).toBe(null); // 200 m behind the back
    expect(info.hintPlace(far, { x: 0, y: 0, z: -1 }, 60).place.id).toBe('a'); // straight ahead
    expect(info.hintPlace(far, { x: 0, y: 0, z: -1 }, 60, 150)).toBe(null); // beyond the reach
  });

  it('drops the index of a tile that was unloaded', () => {
    const ctx = fakeCtx();
    const info = new WorldInfo(ctx);
    info.ensure(50, -12, 200, 4);
    expect(info.streetAt(50, -12)).not.toBe(null);
    ctx.events.emit('tile:unloaded', { key: '0_0', nextLod: null });
    expect(info.streetAt(50, -12)).toBe(null);
  });

  /* A card 3 km north-west of a 250 m city, as Лахта-центр is to the centre. */
  const FAR_CARDS = {
    tower: { name: 'Башня', year: '2019', lat: 1, lon: 1 },
    nothing: { name: 'Пустырь', lat: 2, lon: 2 },
    inside: { name: 'Склады', lat: 0, lon: 0, osm: [7] },
  };
  function farCtx(landmarks) {
    const ctx = fakeCtx();
    ctx.city.toWorld = (lat) => (lat === 0 ? { x: 25, z: -35 } : { x: -2000, z: -2300 });
    ctx.city.inBounds = (x, z, m = 0) => x >= -m && x <= 250 + m && z >= -250 - m && z <= m;
    if (landmarks !== undefined) ctx.world.landmarks = landmarks;
    return ctx;
  }
  const tower = { get: (id) => (id === 'tower' ? { id, height: 400, meta: {} } : null), isReplaced: () => false };

  it('shows a place beyond the city only when a model draws it, pinned to the edge of the map', () => {
    const info = new WorldInfo(farCtx(tower));
    info._setPlaces(FAR_CARDS);
    expect(info.places.map((p) => p.id)).toEqual(['a', 'tower', 'inside']);
    const p = info.placeById.get('tower');
    expect(p.far).toBe(true);
    expect(p.height).toBe(400);
    expect(info.placeById.get('inside').osm).toEqual([7]);
    // on the edge of the city (120 m inside it, cut to a quarter of this small city), on the line from its middle
    // towards the place
    expect(p.mapZ).toBeCloseTo(-250 + 62.5, 5);
    expect(p.mapX).toBeGreaterThan(0);
    expect(p.mapX).toBeLessThan(125);
    expect(p.label).toMatch(/^Башня ↖\u00a0\d/);
    // seen from above the roofs, aimed at the middle of its height; a sight line 30 times its height long
    const eye = { x: 125, y: 100, z: -125 };
    const d = { x: -2125, y: 100, z: -2175 };
    const len = Math.hypot(d.x, d.y, d.z);
    const hit = info.hintPlace(eye, { x: d.x / len, y: d.y / len, z: d.z / len }, 60);
    expect(hit.place.id).toBe('tower');
    expect(info.hintPlace(eye, { x: -d.x / len, y: 0, z: -d.z / len }, 60)).toBe(null);
    expect(info.hintPlace({ ...eye, y: 1.7 }, { x: d.x / len, y: d.y / len, z: d.z / len }, 60)).toBe(null); // street
    // travelled to from inside the city, looking at it
    const pose = info.placePose('tower');
    expect(info.ctx.city.inBounds(pose.x, pose.z)).toBe(true);
    expect(pose.alt).toBeGreaterThan(50);
    expect(pose.yaw).toBeGreaterThan(270);
    expect(pose.yaw).toBeLessThan(360);
  });

  it('leaves out a far place without a model, and waits for the landmarks system when it is not there yet', () => {
    const none = new WorldInfo(farCtx({ get: () => null }));
    none._setPlaces(FAR_CARDS);
    expect(none.places.map((p) => p.id)).toEqual(['a', 'inside']);
    const ctx = farCtx();
    const info = new WorldInfo(ctx);
    info._setPlaces(FAR_CARDS);
    expect(info.placeById.has('tower')).toBe(false);
    ctx.world.landmarks = tower;
    info.hintPlace({ x: 0, y: 2, z: 0 }, { x: 0, y: 0, z: 1 }, 10);
    expect(info.placeById.get('tower').far).toBe(true);
  });

  it('finds where a line from the middle of the city leaves it', () => {
    const b = { minE: 0, maxE: 1000, minN: 0, maxN: 500 };
    const a = edgePoint(b, 5000, -250);
    expect([a.x, a.z].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([1000, -250]);
    const n = edgePoint(b, 500, -5000, 100);
    expect([n.x, n.z].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([500, -400]);
    // an inset larger than the city is cut down to a quarter of it
    const s = edgePoint(b, 500, -5000, 1000);
    expect(s.z).toBeCloseTo(-375, 6);
    const c = edgePoint(b, -1500, 1750);
    expect(c.x).toBeCloseTo(250, 6);
    expect(c.z).toBeCloseTo(0, 6);
  });
});

describe('ui/mapData', () => {
  it('maps world points to the screen and back, with and without rotation', () => {
    for (const rot of [0, 0.7, Math.PI, -2.1]) {
      const v = { x: 120, z: -340, scale: 0.42, w: 400, h: 300, rot };
      const s = toScreen(v, 500, -900);
      const w = toWorld(v, s.x, s.y);
      expect(w.x).toBeCloseTo(500, 6);
      expect(w.z).toBeCloseTo(-900, 6);
    }
    const north = { x: 0, z: 0, scale: 1, w: 200, h: 200, rot: 0 };
    expect(toScreen(north, 0, -50)).toEqual({ x: 100, y: 50 }); // north is up
    expect(toScreen(north, 50, 0)).toEqual({ x: 150, y: 100 }); // east is right
    // heading-up: looking east (rot = 90°) puts the east at the top
    const east = { x: 0, z: 0, scale: 1, w: 200, h: 200, rot: Math.PI / 2 };
    const p = toScreen(east, 50, 0);
    expect(p.x).toBeCloseTo(100, 6);
    expect(p.y).toBeCloseTo(50, 6);
  });

  it('knows where the buildings are and finds an open spot next to one', () => {
    const map = new MapData(fakeCtx());
    expect(map.insideBuilding(25, -35)).toBe(false); // nothing loaded yet
    // one footprint, the house of the test tile, in the worker's layout
    map.fp = {
      tiles: new Int16Array([0, 0]),
      tileStart: new Uint32Array([0, 1]),
      polyStart: new Uint32Array([0, 4]),
      coords: new Float32Array([20, -30, 30, -30, 30, -40, 20, -40]),
      era: new Uint8Array([0]),
    };
    map._tileIndex.set('0_0', 0);
    expect(map.insideBuilding(25, -35)).toBe(true);
    expect(map.insideBuilding(35, -35)).toBe(false);
    expect(map.freeSpotNear(35, -35)).toEqual({ x: 35, z: -35, moved: false });
    const spot = map.freeSpotNear(25, -35);
    expect(spot.moved).toBe(true);
    expect(map.insideBuilding(spot.x, spot.z)).toBe(false);
    expect(Math.hypot(spot.x - 25, spot.z + 35)).toBeLessThan(12);
  });

  it('writes place names where they cover neither another name nor a marker', () => {
    const texts = [];
    const g = {
      save() {},
      restore() {},
      beginPath() {},
      arc() {},
      fill() {},
      stroke() {},
      strokeText() {},
      fillText(t, x, y) {
        texts.push({ t, x, y });
      },
      measureText: (t) => ({ width: t.length * 7 }),
    };
    const v = { x: 0, z: 0, scale: 1, w: 600, h: 300, rot: 0 };
    const places = [
      { id: 'a', label: 'Большой Гостиный двор', x: -100, z: 0, inCity: true },
      { id: 'b', label: 'Аничков мост', x: 0, z: 0, inCity: true }, // its dot sits where a's name would go
      { id: 'c', label: 'Остров', x: 280, z: 0, inCity: true }, // at the right edge: the name flips left
    ];
    const marks = drawPlaces(g, v, places);
    expect(marks.map((m) => m.id)).toEqual(['a', 'b', 'c']);
    const byId = Object.fromEntries(texts.map((t) => [t.t, t]));
    // a's name would run over b's dot: it goes to the left of a's own dot
    expect(byId['Большой Гостиный двор'].x + 21 * 7).toBeLessThan(200);
    expect(byId['Аничков мост'].x).toBeGreaterThan(300);
    expect(byId['Остров'].x + 6 * 7).toBeLessThan(580);
    // nor over the buttons of the map, nor for a dot just off the edge
    texts.length = 0;
    drawPlaces(g, v, places, { avoid: [{ x0: 250, y0: 140, x1: 600, y1: 160 }] });
    expect(texts.map((t) => t.t)).toEqual(['Большой Гостиный двор']);
    texts.length = 0;
    drawPlaces(g, v, [{ id: 'e', label: 'За краем', x: 310, z: 0 }]);
    expect(texts.length).toBe(0);
    // a highlighted place is named even where nothing fits
    texts.length = 0;
    drawPlaces(g, { ...v, w: 60 }, [{ id: 'x', label: 'Очень длинное название места', x: 0, z: 0 }], { active: 'x' });
    expect(texts.length).toBe(1);
  });
});
