/**
 * A page left open while a new version of the site is published. The code files of the build carry a hash in their names,
 * so those of the old version may be gone from the host: whatever has not been loaded yet (the model of a landmark never
 * visited, `src/world/landmark/registry.js`) fails for good, however often it is asked for.
 *
 * `watchRelease` finds that out for certain instead of guessing from the failures: when code fails to load it reads the
 * page of the site again and looks for the entry script this page runs (`assets/index-<hash>.js`). If the page now names
 * another one, a new version is out: event `release:changed {}` (the interface offers a reload, the landmark system stops
 * asking). If it names the same one, or cannot be read, the line is to blame and everything goes on as before.
 *
 * Events on `ctx.events`: listens to `code:failed {what}` (emit it when a script or module could not be had; the
 * main thread's own failures arrive through Vite's `vite:preloadError`), emits `release:changed {}`, again after
 * REMIND_S if more code is missed later.
 */

/** Least time between two looks at the page, and between two offers (s). */
const LOOK_S = 60;
const REMIND_S = 300;

/** File name of the entry script of a built page; null in the development server, whose names never change. */
export function entryOf(src) {
  const m = /([\w.-]+-[\w-]{6,}\.js)(?:[?#].*)?$/.exec(src || '');
  return m ? m[1] : null;
}

/**
 * Whether the text of the site's page belongs to another version than `entry`.
 * @returns {boolean} false too when the text is no page of ours (an error page, a login form)
 */
export function isOtherRelease(html, entry) {
  if (!entry || typeof html !== 'string') return false;
  const names = [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)].map((m) => entryOf(m[1])).filter(Boolean);
  return names.length > 0 && !names.includes(entry);
}

/**
 * @param {Object} o
 * @param {import('./events.js').Events} o.events
 * @param {string} o.url the page of the site
 * @param {string|null} o.entry file name of the entry script that runs (`entryOf`); null: nothing to watch
 * @param {(url: string, init: Object) => Promise<Response>} [o.fetch]
 * @param {() => number} [o.now] seconds
 * @returns {{changed: boolean, check: () => Promise<boolean>, dispose: () => void}}
 */
export function watchRelease({ events, url, entry, fetch = (...a) => globalThis.fetch(...a), now = () => performance.now() / 1000 }) {
  let looked = -Infinity, told = -Infinity;
  const state = {
    changed: false,
    /** Look now if the last look is long enough ago. @returns {Promise<boolean>} whether a new version is out */
    async check() {
      const t = now();
      if (!state.changed && entry && t - looked >= LOOK_S) {
        looked = t;
        try {
          const r = await fetch(url, { cache: 'no-store' });
          if (r.ok) state.changed = isOtherRelease(await r.text(), entry);
        } catch {
          // no line: nothing is known
        }
      }
      if (state.changed && t - told >= REMIND_S) {
        told = t;
        console.warn('[release] a new version of the site is out: code of this one can no longer be loaded, reload the page');
        events.emit('release:changed', {});
      }
      return state.changed;
    },
    dispose() {
      off();
      if (typeof window !== 'undefined') window.removeEventListener('vite:preloadError', onPreload);
    },
  };
  const onPreload = () => void state.check();
  const off = events.on('code:failed', onPreload);
  if (typeof window !== 'undefined') window.addEventListener('vite:preloadError', onPreload);
  return state;
}

/**
 * The hash that brings the player back to where he stands and looks, in the same city at the same hour (core/params.js);
 * what else the page was opened with (`quality`, `set.*`) is kept.
 * @param {import('./engine.js').Ctx} ctx
 * @param {string} [hash] the present one
 */
export function returnHash(ctx, hash = '') {
  const p = ctx.player, at = ctx.city.fromWorld(p.position.x, p.position.z);
  const mine = { city: ctx.city.id, pos: `${at.lat.toFixed(6)},${at.lon.toFixed(6)}`, look: `${p.yawDeg.toFixed(1)},${p.pitchDeg.toFixed(1)}`, time: ctx.env.time.toFixed(3) };
  if (p.mode === 'fly') mine.pos += `,${Math.max(3.1, p.position.y + p.eyeHeight).toFixed(1)}`;
  const rest = hash.replace(/^#/, '').split('&').filter((s) => s.includes('=') && !(s.split('=')[0] in mine) && !s.startsWith('at='));
  return `#${[...rest, ...Object.keys(mine).map((k) => `${k}=${mine[k]}`)].join('&')}`;
}
