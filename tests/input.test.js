import { afterEach, describe, expect, it, vi } from 'vitest';
import { Input } from '../src/core/input.js';

afterEach(() => vi.unstubAllGlobals());

describe('pointer lock', () => {
  const element = () => ({ asked: 0, requestPointerLock() { this.asked++; return Promise.resolve(); } });

  it('is asked for in the browser of a person', async () => {
    vi.stubGlobal('navigator', { webdriver: false });
    const el = element();
    vi.stubGlobal('document', { pointerLockElement: el });
    const input = new Input({ element: el });
    expect(input.allowLock).toBe(true);
    expect(await input.requestLock()).toBe(true);
    expect(el.asked).toBe(1);
  });

  it('is never taken in a browser driven by a script: headless Chromium floods the page with mouse moves then', async () => {
    vi.stubGlobal('navigator', { webdriver: true });
    const el = element();
    const input = new Input({ element: el });
    expect(input.allowLock).toBe(false);
    expect(await input.requestLock()).toBe(false);
    expect(el.asked).toBe(0);
    expect(new Input({ element: el, allowLock: false }).allowLock).toBe(false);
  });
});
