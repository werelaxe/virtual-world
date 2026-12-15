import { describe, it, expect } from 'vitest';
import { parseParams } from '../src/core/params.js';

describe('parseParams', () => {
  it('has sane defaults', () => {
    const p = parseParams('', '');
    expect(p).toMatchObject({ pos: null, look: null, systems: null, shot: false, debug: false });
    expect(p.city).toBeUndefined();
    expect(p.time).toBeUndefined();
    expect(p.landmark).toBeUndefined();
  });

  it('reads every documented parameter from the query string', () => {
    const p = parseParams('?city=spb&pos=59.9386,30.3161,120&look=315,-20&time=21.5&day=355&quality=low&systems=sky,player,%20tiles&shot=1&debug=1&set.sky.haze=2');
    expect(p.city).toBe('spb');
    expect(p.pos).toEqual({ lat: 59.9386, lon: 30.3161, alt: 120 });
    expect(p.look).toEqual({ yaw: 315, pitch: -20 });
    expect(p.time).toBe(21.5);
    expect(p.day).toBe(355);
    expect(p.quality).toBe('low');
    expect(p.systems).toEqual(['sky', 'player', 'tiles']);
    expect(p.shot).toBe(true);
    expect(p.debug).toBe(true);
    expect(p.raw['set.sky.haze']).toBe('2');
  });

  it('alt is optional; look pitch is optional and clamped', () => {
    expect(parseParams('?pos=59.9,30.3').pos).toEqual({ lat: 59.9, lon: 30.3, alt: undefined });
    expect(parseParams('?look=90').look).toEqual({ yaw: 90, pitch: 0 });
    expect(parseParams('?look=90,-200').look).toEqual({ yaw: 90, pitch: -89 });
  });

  it('a plain hash is a landmark id; at= does the same', () => {
    expect(parseParams('', '#isaac').landmark).toBe('isaac');
    expect(parseParams('', '#Palace-Bridge').landmark).toBe('palace-bridge');
    expect(parseParams('?at=kazan', '').landmark).toBe('kazan');
    expect(parseParams('', '#<script>').landmark).toBeUndefined();
  });

  it('the hash may carry parameters and wins over the query string', () => {
    const p = parseParams('?time=10&city=spb', '#time=22&pos=59.95,30.31,2&isaac');
    expect(p.time).toBe(22);
    expect(p.city).toBe('spb');
    expect(p.pos).toEqual({ lat: 59.95, lon: 30.31, alt: 2 });
    expect(p.landmark).toBe('isaac');
  });

  it('ignores garbage instead of throwing', () => {
    const p = parseParams('?pos=abc,def&look=&time=noon&day=9999&quality=insane&city=../../etc&%E0%A4%A=1&systems=', '#');
    expect(p.pos).toBeNull();
    expect(p.look).toBeNull();
    expect(p.time).toBeUndefined();
    expect(p.day).toBe(365);
    expect(p.quality).toBeUndefined();
    expect(p.city).toBeUndefined();
    expect(p.systems).toEqual([]);
    expect(parseParams('?pos=95,30').pos).toBeNull(); // latitude out of range
    expect(parseParams('?time=25').time).toBe(1);
    expect(parseParams('?time=-1').time).toBe(23);
  });
});
