import { describe, it, expect } from 'vitest';
import { PerspectiveCamera } from 'three';
import { EyeAdaptation, marchHeights, shadeExposure, SHADE_EV } from '../src/render/adapt.js';

/** A street 18 m wide that runs north-south between houses 20 m high. */
const street = (x) => (Math.abs(x) < 9 ? 0 : 20);
const flat = () => 0;

function camera(yaw = 0) {
  const c = new PerspectiveCamera(60, 16 / 9, 0.1, 5000);
  c.position.set(0, 1.7, 0);
  c.rotation.y = yaw;
  c.updateMatrixWorld(true);
  return c;
}
const dir = (elevation, x, z) => {
  const c = Math.cos(elevation);
  const l = Math.hypot(x, z);
  return { x: (c * x) / l, y: Math.sin(elevation), z: (c * z) / l };
};

describe('the eye in the shade', () => {
  it('opens by half a stop in full shade, not at all in the sun or under cloud', () => {
    expect(shadeExposure(1, 1)).toBeCloseTo(2 ** SHADE_EV, 5);
    expect(shadeExposure(0.3, 1)).toBe(1);
    expect(shadeExposure(1, 0)).toBe(1);
    expect(shadeExposure(0.7, 1)).toBeGreaterThan(1);
    expect(shadeExposure(0.7, 1)).toBeLessThan(2 ** SHADE_EV);
  });

  it('marches rays to the ground, to a wall and past everything', () => {
    // straight down from 10 m
    expect(marchHeights(flat, 0, 10, 0, 0, -1, 0, 1, 1.2, 100)).toBeCloseTo(10, 0);
    // level towards a wall 9 m away
    expect(Math.abs(marchHeights(street, 0, 1.7, 0, 1, 0, 0, 1, 1.2, 100) - 9)).toBeLessThan(0.6);
    expect(marchHeights(street, 0, 1.7, 0, 0, 1, 0, 1, 1.2, 100)).toBe(-1);
  });

  it('finds the shade of a street across the sun and the sun of a street along it', () => {
    const across = new EyeAdaptation();
    across.update(0.016, camera(), dir(0.5, 1, 0), 1, street, true);
    expect(across.shade).toBeGreaterThan(0.85);
    expect(across.factor).toBeGreaterThan(1.3);
    const along = new EyeAdaptation();
    along.update(0.016, camera(), dir(0.5, 0, 1), 1, street, true);
    expect(along.shade).toBeLessThan(0.3);
    expect(along.factor).toBeCloseTo(1, 2);
    const open = new EyeAdaptation();
    open.update(0.016, camera(), dir(0.2, 1, 0), 1, flat, true);
    expect(open.factor).toBe(1);
  });

  it('eases, jumps with a teleport and lets go when the sun is gone', () => {
    const eye = new EyeAdaptation();
    const cam = camera();
    eye.update(0.016, cam, dir(0.5, 0, 1), 1, street);
    expect(eye.factor).toBeCloseTo(1, 2);
    // the sun turns across the street: the exposure follows in seconds, not in a frame
    const sun = dir(0.5, 1, 0);
    eye.update(0.016, cam, sun, 1, street);
    expect(eye.factor).toBeLessThan(1.05);
    for (let i = 0; i < 600; i++) eye.update(0.016, cam, sun, 1, street);
    expect(eye.factor).toBeGreaterThan(1.3);
    // a teleport takes a new reading at once
    cam.position.x = 0;
    cam.position.z = 500;
    cam.updateMatrixWorld(true);
    eye.update(0.016, cam, dir(0.5, 0, 1), 1, street);
    expect(eye.factor).toBeCloseTo(1, 1);
    for (let i = 0; i < 400; i++) eye.update(0.016, cam, sun, 0, street);
    expect(eye.factor).toBeCloseTo(1, 1);
    expect(eye.update(0.016, cam, sun, 1, null)).toBeGreaterThanOrEqual(1);
    expect(Number.isFinite(eye.factor)).toBe(true);
  });
});
