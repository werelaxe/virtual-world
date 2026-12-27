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
import { useCity } from './cities/index.js';
import { Engine } from './core/engine.js';
import { StartOverlay } from './core/overlay.js';
import { entryOf, watchRelease } from './core/release.js';
import { loadSystems } from './systems.js';
import { LAST_CITY, chooseCity, createCurtain, leadsAway, leaveCity, pickCity, plainAddress } from './ui/choose.js';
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

/** Take the picture away as soon as the city can be seen: from above behind the start screen, else the near streets; the walk does not wait for it. */
function liftCurtain(curtain, ctx) {
  const t0 = performance.now();
  const seen = () => {
    const flight = ctx.world.opening, tiles = ctx.world.tiles;
    if (flight && flight.state === 'sky') return flight.cityReady;
    return !tiles || !tiles.stats || tiles.stats.nearReadyMs !== null;
  };
  const off = ctx.events.on('ui:start', () => lift());
  const timer = setInterval(() => {
    if (seen() || ctx.city.error || performance.now() - t0 > 15000) lift();
  }, 200);
  function lift() {
    clearInterval(timer);
    off();
    curtain.lift();
  }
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
  // Until there is a city to move in, another address (back, forward, a link typed over the cards) opens the page anew.
  const anew = () => location.reload();
  window.addEventListener('hashchange', anew);
  const picture = (city) => `${new URL('cards/', document.baseURI).href}${encodeURIComponent(city)}.webp`;
  /** The picture of the city behind the words of the loading, for people only. @type {{lift: () => void}|null} */
  let curtain = null;
  if (!id) {
    overlayEl.hidden = true;
    const choice = await chooseCity({ list, last: storage.get(LAST_CITY, null), cards: picture('').replace(/\.webp$/, '') });
    id = choice.id;
    curtain = createCurtain({ src: picture(id), from: choice.rect });
    choice.leave();
    overlayEl.hidden = false;
    if (overlayEl.animate) overlayEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 650, fill: 'backwards' }); // the words after the picture
    // a reload stays in this city, «назад» brings the choice back; what else the address says (`quality`, `time`) is kept
    try {
      const rest = plainAddress('', location.hash).slice(1);
      history.replaceState({ vwChoice: true }, '');
      history.pushState({ vwChosen: true }, '', `#city=${encodeURIComponent(id)}${rest ? `&${rest}` : ''}`);
    } catch (err) {
      console.warn('[main] the address does not keep the city:', err && err.message); // (a frame without an address of its own)
    }
  } else if (!params.shot && list.some((c) => c.id === id)) {
    storage.set(LAST_CITY, id);
    curtain = createCurtain({ src: picture(id) });
  }
  overlayEl.classList.toggle('picture', !!curtain);
  const said = list.find((c) => c.id === id);
  const overlay = new StartOverlay({ element: overlayEl });
  if (!params.shot) {
    if (said && said.name && said.name.ru) overlay.setTitle(said.name.ru);
    overlay.setStatus('Открываем карту города…');
    overlay.setProgress(0.04);
  }
  const city = await loadCity({ id, baseUrl, list });
  if (city.error) console.error(`[main] cannot load city "${city.id}": ${city.error.message}`);
  // what the shared code asks about this city (streets, plates, climate, …), there before any system starts
  city.mod = await useCity(city.id);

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
    overlay.showError('Не удалось запустить графику: браузер или видеокарта не поддерживают WebGL 2.');
    throw err;
  }
  const ctx = engine.ctx;
  vw.engine = engine;
  vw.ctx = ctx;
  // the workers get the same tables before their first task (functions cannot be posted)
  await ctx.workers.broadcast('city.use', { id: city.id });

  overlay.connect({ input: ctx.input, events });
  ctx.ui.overlay = overlay;
  overlay.setTitle(city.name.ru || city.id);
  document.title = city.error ? 'Виртуальный город' : `${city.name.ru || city.id} — виртуальный город`;
  if (params.shot) overlay.disable();
  else overlay.setStatus('Загружаем город…');
  overlay.setProgress(0.1);

  ctx.player.teleport(initialPose(ctx));

  const entries = await loadSystems({
    only: params.systems,
    // The test city asks for its stand-in world; an explicit ?systems= list is taken literally.
    optional: !params.systems && city.manifest.devScene ? ['devscene'] : [],
  });
  for (const entry of entries) engine.systems.add(entry);
  // the start of the systems is most of the wait before the first picture: the bar goes with them
  const all = engine.systems.order;
  const step = setInterval(() => overlay.setProgress(0.35 + (0.6 * all.filter((r) => r.state !== 'pending').length) / Math.max(1, all.length)), 120);
  overlay.setProgress(0.35);
  overlay.setStatus('Строим город…');
  try {
    await engine.initSystems();
  } finally {
    clearInterval(step);
  }
  // Systems may have provided the ground by now: stand on it.
  if (ctx.player.mode === 'walk') ctx.player.position.y = ctx.player.groundHeight(ctx.player.position.x, ctx.player.position.z);
  ctx.player.syncCamera();

  // a page left open while a new version was published can no longer load its own code: find out and say so
  watchRelease({ events, url: document.baseURI.replace(/#.*$/, ''), entry: entryOf(import.meta.url) });
  engine.start();
  await engine.ready;
  if (curtain) liftCurtain(curtain, ctx);

  if (!params.shot) {
    const back = list.length > 1 ? { label: 'Выбрать город', go: () => leaveCity() } : null;
    if (city.error) overlay.showError(`Не удалось загрузить данные города «${city.name.ru || city.id}».`, back);
    else overlay.showStart();
  }

  window.removeEventListener('hashchange', anew);
  window.addEventListener('hashchange', () => {
    const p = parseParams('', location.hash);
    // another city, or the way back to the choice: a page holds one city, so it starts anew
    const choice = !p.city && !parseParams(location.search).city && !params.shot && list.length > 1 && ((history.state && history.state.vwChoice) || (!p.pos && !p.landmark && p.time === undefined));
    if (choice || leadsAway(p, list, city.id)) {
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
