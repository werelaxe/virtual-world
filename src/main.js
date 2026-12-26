/**
 * Entry point: reads the URL, loads the city manifest, creates the engine and the systems, starts the loop.
 *
 * `window.__vw = { ctx, engine, ready, stats() }` is the hook for tools (scripts/shot.mjs) and for the
 * browser console: `ready` resolves when the systems are initialised and the first frame was rendered (it
 * rejects when the engine cannot start at all); `stats()` returns `engine.getStats()`.
 */
import { parseParams } from './core/params.js';
import { Events } from './core/events.js';
import { Settings } from './core/settings.js';
import { loadCity, loadCityList } from './core/city.js';
import { cityModule } from './cities/index.js';
import { Engine } from './core/engine.js';
import { StartOverlay } from './core/overlay.js';
import { entryOf, watchRelease } from './core/release.js';
import { loadSystems } from './systems.js';
import { LAST_CITY, chooseCity, pickCity } from './ui/choose.js';
import { storage } from './ui/dom.js';

const params = parseParams(location.search, location.hash);

let resolveReady;
let rejectReady;
const vw = {
  /** @type {import('./core/engine.js').Ctx|null} */
  ctx: null,
  /** @type {Engine|null} */
  engine: null,
  /** @type {Promise<void>} */
  ready: new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  }),
  /** Set when the engine could not start. @type {string|null} */
  error: null,
  stats: () => (vw.engine ? vw.engine.getStats() : { ready: false, idle: false, error: vw.error }),
};
vw.ready.catch(() => {}); // boot failures are reported below; avoid an "unhandled rejection" on top
window.__vw = vw;

/** Where the player starts: `pos` beats a landmark, which beats the manifest's spawn; `look` refines it. */
function initialPose(ctx) {
  const city = ctx.city;
  let pose = city.spawnPose();
  if (params.landmark) {
    const p = city.landmarkPose(params.landmark);
    if (p) pose = p;
    else console.warn(`[main] the city has no landmark "${params.landmark}"`);
  }
  if (params.pos) {
    const w = city.toWorld(params.pos.lat, params.pos.lon);
    pose = { x: w.x, z: w.z, alt: params.pos.alt, yaw: params.look ? params.look.yaw : 0, pitch: 0 };
  }
  if (params.look) {
    pose.yaw = params.look.yaw;
    pose.pitch = params.look.pitch;
  }
  return pose;
}

async function boot() {
  const overlayEl = document.getElementById('overlay');
  if (params.shot) overlayEl.hidden = true;

  const events = new Events();
  const settings = new Settings({ events, persist: !params.shot });
  if (params.quality) settings.applyPreset(params.quality, { persist: false });
  // `set.<key>=<value>` overrides a setting for this session (handy for screenshots and bisecting a look).
  for (const key of Object.keys(params.raw)) {
    if (key.startsWith('set.')) settings.set(key.slice(4), params.raw[key], { persist: false });
  }

  // Relative to the page, so the site works under any sub-path.
  const baseUrl = new URL('data/', document.baseURI).href;
  // Which city: the link says so, or the visitor chooses; nothing of a city is asked for before that.
  const list = await loadCityList(baseUrl);
  let id = pickCity(params, list);
  if (!id) {
    overlayEl.hidden = true;
    const cards = new URL('cards/', document.baseURI).href;
    id = await chooseCity({ list, last: storage.get(LAST_CITY, null), cards });
    overlayEl.hidden = false;
    // a reload stays in this city, «назад» brings the choice back; what else the address says (`quality`, `time`) is kept
    const rest = location.hash.replace(/^#/, '').split('&').filter((s) => s.includes('=') && !s.startsWith('city='));
    history.pushState(null, '', `#${[`city=${encodeURIComponent(id)}`, ...rest].join('&')}`);
  }
  const city = await loadCity({ id, baseUrl, list });
  if (city.error) console.error(`[main] cannot load city "${city.id}": ${city.error.message}`);
  // what the shared code asks about this city (streets, plates, climate, …), there before any system starts
  city.mod = await cityModule(city.id);

  let engine;
  try {
    engine = new Engine({
      canvas: document.getElementById('view'),
      city,
      events,
      settings,
      params,
      uiRoot: document.getElementById('ui'),
    });
  } catch (err) {
    const overlay = new StartOverlay({ element: overlayEl });
    overlay.showError('Не удалось запустить графику: браузер или видеокарта не поддерживают WebGL 2.');
    throw err;
  }
  const ctx = engine.ctx;
  vw.engine = engine;
  vw.ctx = ctx;

  const overlay = new StartOverlay({ element: overlayEl, input: ctx.input, events });
  ctx.ui.overlay = overlay;
  overlay.setTitle(city.name.ru || city.id);
  document.title = city.error ? 'Виртуальный город' : `${city.name.ru || city.id} — виртуальный город`;
  if (params.shot) overlay.disable();
  else overlay.setStatus('Загрузка…');

  ctx.player.teleport(initialPose(ctx));

  const entries = await loadSystems({
    only: params.systems,
    // The test city asks for its stand-in world; an explicit ?systems= list is taken literally.
    optional: !params.systems && city.manifest.devScene ? ['devscene'] : [],
  });
  for (const entry of entries) engine.systems.add(entry);
  await engine.initSystems();
  // Systems may have provided the ground by now: stand on it.
  if (ctx.player.mode === 'walk') ctx.player.position.y = ctx.player.groundHeight(ctx.player.position.x, ctx.player.position.z);
  ctx.player.syncCamera();

  // a page left open while a new version was published can no longer load its own code: find out and say so
  watchRelease({ events, url: document.baseURI.replace(/#.*$/, ''), entry: entryOf(import.meta.url) });
  engine.start();
  await engine.ready;

  if (!params.shot) {
    if (city.error) overlay.showError(`Не удалось загрузить данные города «${city.id}».`);
    else overlay.showStart();
  }

  window.addEventListener('hashchange', () => {
    const p = parseParams('', location.hash);
    // another city, or the way back to the choice: a page holds one city, so it starts anew
    if (p.city ? p.city !== city.id : !p.pos && !p.landmark && p.time === undefined && !params.shot && list.length > 1) {
      location.reload();
      return;
    }
    if (p.pos) {
      ctx.player.teleport({ lat: p.pos.lat, lon: p.pos.lon, alt: p.pos.alt, yaw: p.look ? p.look.yaw : undefined, pitch: p.look ? p.look.pitch : undefined });
    } else if (p.landmark) {
      if (!ctx.player.teleportToLandmark(p.landmark)) console.warn(`[main] the city has no landmark "${p.landmark}"`);
    }
    if (p.time !== undefined) {
      ctx.env.setTime(p.time);
      events.emit('env:time', { time: ctx.env.time });
    }
  });
}

boot().then(resolveReady, (err) => {
  vw.error = String((err && err.message) || err);
  console.error('[main] boot failed:', err);
  rejectReady(err);
});
