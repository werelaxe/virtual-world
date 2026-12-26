import { describe, it, expect } from 'vitest';
import { Events } from '../src/core/events.js';
import { entryOf, isOtherRelease, returnHash, watchRelease } from '../src/core/release.js';
import { parseParams } from '../src/core/params.js';

const page = (name) => `<!DOCTYPE html><html><head><script type="module" crossorigin src="./assets/${name}"></script></head><body></body></html>`;
const ok = (text) => ({ ok: true, text: async () => text });

describe('a page older than the site', () => {
  it('knows its entry script by the hash in the name, and none in development', () => {
    expect(entryOf('https://a.b/c/assets/index-nUtCFKhi.js')).toBe('index-nUtCFKhi.js');
    expect(entryOf('https://a.b/assets/index-D_-x9aB2.js?v=1')).toBe('index-D_-x9aB2.js');
    expect(entryOf('http://127.0.0.1:5173/src/main.js?t=17')).toBe(null);
  });

  it('tells another release from an error page', () => {
    expect(isOtherRelease(page('index-aaaaaaaa.js'), 'index-aaaaaaaa.js')).toBe(false);
    expect(isOtherRelease(page('index-bbbbbbbb.js'), 'index-aaaaaaaa.js')).toBe(true);
    expect(isOtherRelease('<html>502 Bad Gateway</html>', 'index-aaaaaaaa.js')).toBe(false);
    expect(isOtherRelease(page('index-bbbbbbbb.js'), null)).toBe(false);
  });

  it('looks at the site only when code fails, at most once a minute, and says it once in five', async () => {
    const events = new Events();
    let t = 0, looks = 0, told = 0, body = page('index-aaaaaaaa.js');
    events.on('release:changed', () => told++);
    const w = watchRelease({ events, url: 'https://a.b/', entry: 'index-aaaaaaaa.js', now: () => t, fetch: async () => (looks++, typeof body === 'string' ? ok(body) : Promise.reject(new Error('offline'))) });
    const fail = async () => {
      events.emit('code:failed', { what: 'landmark x' });
      await new Promise((r) => setTimeout(r, 0));
    };
    expect(looks).toBe(0);
    await fail();
    await fail();
    expect([looks, told]).toEqual([1, 0]);
    t = 61;
    body = null; // the line is down
    await fail();
    expect([looks, told, w.changed]).toEqual([2, 0, false]);
    t = 125;
    body = page('index-bbbbbbbb.js');
    await fail();
    expect([looks, told, w.changed]).toEqual([3, 1, true]);
    t = 200;
    await fail();
    expect([looks, told]).toEqual([3, 1]);
    t = 500;
    await fail();
    expect([looks, told]).toEqual([3, 2]);
    w.dispose();
    t = 5000;
    await fail();
    expect(told).toBe(2);
  });

  it('comes back to the same place, look and hour', () => {
    const ctx = {
      city: { id: 'spb', fromWorld: () => ({ lat: 59.9377123, lon: 30.3342678 }) },
      env: { time: 21.25 },
      player: { position: { x: 1, y: 148.3, z: 2 }, eyeHeight: 1.7, yawDeg: 12.34, pitchDeg: -5, mode: 'fly' },
    };
    const p = parseParams('', returnHash(ctx, '#city=spb&pos=1,2&isaac&at=isaac&quality=low'));
    expect(p).toMatchObject({ city: 'spb', quality: 'low', time: 21.25, look: { yaw: 12.3, pitch: -5 }, pos: { lat: 59.937712, lon: 30.334268, alt: 150 } });
    expect(p.landmark).toBe(undefined);
    ctx.player.mode = 'walk';
    expect(parseParams('', returnHash(ctx)).pos.alt).toBe(undefined);
  });
});
