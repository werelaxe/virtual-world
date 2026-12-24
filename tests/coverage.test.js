/** Alpha to coverage of thin things (src/render/coverage.js): the switch, and the pass into a target without samples. */
import { describe, it, expect } from 'vitest';
import { MeshStandardMaterial } from 'three';
import { coverageMaterial, coverageUniform, setCoverage, withoutCoverage } from '../src/render/coverage.js';

describe('coverage of thin things', () => {
  it('switches every material that takes part, once per change of the mode', () => {
    setCoverage(false);
    const a = coverageMaterial(new MeshStandardMaterial());
    expect(coverageMaterial(a)).toBe(a);
    expect(a.alphaToCoverage).toBe(false);
    const v = a.version;
    setCoverage(true);
    setCoverage(true);
    expect([a.alphaToCoverage, coverageUniform.value, a.version - v]).toEqual([true, 1, 1]);
    expect(coverageMaterial(new MeshStandardMaterial()).alphaToCoverage).toBe(true); // made while it is on
    a.dispose();
    setCoverage(false);
    expect(a.alphaToCoverage).toBe(true); // no longer looked after
  });

  it('a pass without samples falls back to the dither and the mode comes back, also after an error', () => {
    setCoverage(true);
    let seen = null;
    withoutCoverage(() => (seen = coverageUniform.value));
    expect([seen, coverageUniform.value]).toEqual([0, 1]);
    expect(() => withoutCoverage(() => { throw new Error('x'); })).toThrow('x');
    expect(coverageUniform.value).toBe(1);
    setCoverage(false);
  });
});
