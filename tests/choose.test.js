import { describe, expect, it } from 'vitest';
import { pickCity, sizeText } from '../src/ui/choose.js';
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
});
