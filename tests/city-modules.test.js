import { describe, expect, it } from 'vitest';
import { NEUTRAL, cityModule, withNeutral } from '../src/cities/index.js';

describe('the city module', () => {
  it('is found by the id of the city', async () => {
    expect((await cityModule('spb')).id).toBe('spb');
    expect((await cityModule('msk')).id).toBe('msk');
  });
  it('gives a city without a module the neutral rules', async () => {
    const m = await cityModule('_test');
    expect(m).toEqual({ ...NEUTRAL, id: '_test' });
  });
  it('is one frozen object per city', async () => {
    const m = await cityModule('spb');
    expect(Object.isFrozen(m)).toBe(true);
    expect(await cityModule('spb')).toBe(m);
    expect(Object.isFrozen(withNeutral(null))).toBe(true);
  });
});
