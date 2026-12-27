import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { leadsAway, pickCity, plainAddress, sizeText } from '../src/ui/choose.js';
import { BOOT_SHARE, StartOverlay } from '../src/core/overlay.js';
import { parseParams } from '../src/core/params.js';

const LIST = [
  { id: 'spb', bbox: { minLat: 59.9, maxLat: 59.98, minLon: 30.23, maxLon: 30.425 }, places: ['isaac', 'kazan'] },
  { id: 'msk', bbox: { minLat: 55.568, maxLat: 55.915, minLon: 37.365, maxLon: 37.845 }, places: ['kremlin'] },
];
const of = (hash, list = LIST) => pickCity(parseParams('', hash), list);

describe('which city a link opens', () => {
  it('takes the city it names, also one that is not listed', () => {
    expect(of('#city=msk')).toBe('msk');
    expect(of('#city=_test&systems=sky')).toBe('_test');
  });
  it('finds the city of a place or a landmark', () => {
    expect(of('#pos=55.7539,37.6208')).toBe('msk');
    expect(of('#pos=59.94,30.31,40&look=90,0')).toBe('spb');
    expect(of('#pos=55.95,37.6')).toBe('msk'); // outside the data, but nowhere near the other one
    expect(of('#kremlin')).toBe('msk');
    expect(of('#at=isaac')).toBe('spb');
  });
  it('keeps links older than the choice in the first city', () => {
    expect(of('#pos=1,2')).toBe('spb');
    expect(of('#nowhere')).toBe('spb');
    expect(of('#shot=1')).toBe('spb');
  });
  it('lets the visitor choose when nothing says which, and only when there is a choice', () => {
    expect(of('')).toBe(null);
    expect(of('#quality=low&time=21')).toBe(null);
    expect(of('', LIST.slice(0, 1))).toBe('spb');
    expect(of('', [])).toBe('spb');
  });
  it('says how much comes first', () => {
    expect(sizeText(27.3e6)).toBe('первая загрузка около 27\u00a0МБ');
    expect(sizeText(undefined)).toBe('');
  });
  it('leaves the city and the place out of the address on the way back, and nothing else', () => {
    expect(plainAddress('', '#city=spb')).toBe('');
    expect(plainAddress('', '#city=spb&quality=low&set.ui.hud=false&time=21')).toBe('#quality=low&set.ui.hud=false&time=21');
    expect(plainAddress('?city=msk&key=abc&flag', '#pos=59.94,30.31&look=90,0')).toBe('?key=abc&flag');
    expect(plainAddress('?at=isaac', '#kremlin')).toBe('');
    // and what is left lets the visitor choose
    expect(of(plainAddress('', '#city=msk&pos=55.75,37.62&quality=low'))).toBe(null);
  });
});

describe('a link typed into the page of a city', () => {
  const away = (hash, id) => leadsAway(parseParams('', hash), LIST, id);
  it('opens the other city when it names it, its place or its landmark', () => {
    expect(away('#city=msk', 'spb')).toBe(true);
    expect(away('#pos=55.75,37.62', 'spb')).toBe(true);
    expect(away('#isaac', 'msk')).toBe(true);
  });
  it('stays for a place of this city and for what nobody knows', () => {
    expect(away('#city=msk', 'msk')).toBe(false);
    expect(away('#pos=55.75,37.62', 'msk')).toBe(false);
    expect(away('#nowhere', 'msk')).toBe(false);
    expect(away('#pos=1,2', 'msk')).toBe(false);
    expect(away('#time=21', 'msk')).toBe(false);
    expect(away('#pos=59.94,30.31', '_test')).toBe(false);
  });
});

describe('the cities of this site', () => {
  const list = JSON.parse(readFileSync(new URL('../public/data/cities.json', import.meta.url), 'utf8'));
  it('have what their cards show and what finds the city of a link', () => {
    for (const c of list) {
      expect(c.name.ru, c.id).toBeTruthy();
      expect(c.line && c.line.ru, c.id).toBeTruthy();
      expect(c.bbox.maxLat, c.id).toBeGreaterThan(c.bbox.minLat);
      expect(c.places.length, c.id).toBeGreaterThan(0);
    }
  });
  it('have a picture that is quick to load', () => {
    for (const c of list) {
      const file = new URL(`../public/cards/${c.id}.webp`, import.meta.url), size = statSync(file).size;
      expect(readFileSync(file).toString('latin1', 8, 12), c.id).toBe('WEBP');
      expect(size, c.id).toBeLessThan(150e3);
    }
  });
  it('open old links in Petersburg', () => {
    for (const hash of ['#isaac', '#at=kazan', '#pos=59.9385,30.3161', '#pos=59.95,30.31,120&look=180,-10']) expect(of(hash, list), hash).toBe('spb');
  });
});

describe('the loading before the interface is there', () => {
  const node = () => ({ textContent: '', hidden: true, style: {}, classList: { add() {}, remove() {} }, addEventListener() {}, removeEventListener() {}, appendChild() {} });
  const page = () => {
    const parts = { title: node(), status: node(), hints: node(), bar: { ...node(), firstElementChild: node() } };
    return { parts, element: { ...node(), querySelector: (q) => parts[/role="(\w+)"/.exec(q)[1]] } };
  };
  it('goes forward only, up to the part that belongs to it', () => {
    const { parts, element } = page();
    const o = new StartOverlay({ element });
    const width = () => parseFloat(parts.bar.firstElementChild.style.width);
    o.setProgress(0.5);
    expect(width()).toBeCloseTo(50 * BOOT_SHARE);
    o.setProgress(0.2);
    expect(width()).toBeCloseTo(50 * BOOT_SHARE);
    o.setProgress(3);
    expect(width()).toBeCloseTo(100 * BOOT_SHARE);
  });
  it('listens to the pointer lock once, when the engine is there', () => {
    const { element } = page();
    const o = new StartOverlay({ element });
    let heard = 0;
    const events = { on: () => (heard++, () => {}) };
    o.connect({ events });
    o.connect({ events });
    expect(heard).toBe(1);
  });
});
