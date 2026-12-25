/**
 * The interface (system `ui`): start screen, menu (places, map, time and weather, settings, controls), the HUD
 * of the walk, information cards and photo mode. Everything is DOM over the canvas, in Russian.
 *
 * It owns one element, `.vw-ui`, inside `ctx.ui.root`, and extends `ctx.ui` with the API below. Other systems
 * use it defensively (`ctx.ui.addPanel && ctx.ui.addPanel({...})`): the interface may be absent
 * (`?systems=` without `ui`).
 *
 * ```js
 * // a page in the menu
 * ctx.ui.addPanel({ id: 'transit', title: 'Транспорт', order: 35, mount(body, ctx) { body.textContent = '…'; } });
 * // an element on the HUD; slots: 'tl' 'tc' 'tr' 'bl' 'bc' 'br' (corners and edges of the screen)
 * ctx.ui.addHud({ id: 'speed', slot: 'bl', element: myDiv, order: 50 });
 * // a line on the «Управление» page for an action of yours
 * ctx.ui.describeAction('horn', 'Гудок', 'Транспорт');
 * ctx.ui.toast('Мосты разведены');
 * ctx.ui.showCard({ title: 'Трамвай № 3', kicker: 'Маршрут', rows: [['Интервал', '8 минут']], text: '…' });
 * ```
 *
 * More of the API (see the object built at the end of `create`): `openMenu(panel?)`, `closeMenu()`,
 * `toggleMenu(panel?)`, `openSetting(key)`, `travelTo(placeId)`, `travelToPoint(x, z, 'walk'|'fly')`,
 * `showOnMap(placeId)`, `routeTo(placeId)`, `showPlaceInList(placeId)`, `showPlace(placeId)`, `showBuilding(info)`, `hideCard()`,
 * `interact()`, `setPhotoMode(on)`, `savePhoto()`, `setHudVisible(on)`, `showStart()`, `start()`,
 * `removePanel(id)`; `state` (read only: `phase`, `started`, `menu`, `photo`, `shown`, `touch`, `lockRefused`),
 * `layer` (the `.vw-ui` element), `info` (places and tile queries, worldInfo.js), `map` (the city plan,
 * mapData.js). Built-in panel ids: `places`, `map`, `walks`, `time`, `settings`, `help`.
 *
 * Events (on `ctx.events`): `ui:ready {ui}` — the API above is in place (a system that started earlier adds
 * its panel then: `if (ctx.ui.addPanel) add(); else ctx.events.on('ui:ready', add)`); `ui:start {}` — fired
 * synchronously inside the click or key press that begins the walk (resume an AudioContext there);
 * `ui:menu {open, panel}`; `ui:photo {active, saved?}`; `ui:hud {visible}`; `ui:card {open, kind, id}`;
 * `ui:travel {id, x, z}`.
 *
 * Screenshot mode (`?shot=1`) keeps the interface hidden and idle unless the URL has `set.ui.show=1`; then the
 * HUD shows at once (no start screen; `ctx.ui.showStart()` brings it up for a picture).
 */
import { h, ICONS, isTouch } from './dom.js';
import { installStyles } from './styles.js';
import { WorldInfo } from './worldInfo.js';
import { MapData } from './mapData.js';
import { createMenu } from './menu.js';
import { createStart } from './start.js';
import { createHud } from './hud.js';
import { createCards } from './cards.js';
import { createPhoto } from './photo.js';
import { createPlacesPanel } from './panels/places.js';
import { createMapPanel } from './panels/map.js';
import { createTimePanel } from './panels/time.js';
import { createSettingsPanel } from './panels/settings.js';
import { createHelpPanel } from './panels/help.js';
import { createWalksPanel } from './panels/walks.js';
import { createWalks } from './walks.js';
import { keyName } from './text.js';
import { returnHash } from '../core/release.js';

const CATEGORY = 'Интерфейс';
/** Actions the interface adds to `ctx.input` (kept when another system bound them first). */
const ACTIONS = { hud: ['KeyH'], minimap: ['KeyN'], photo: ['KeyP'], photoSave: ['Enter'] };
/** Keys of `ctx.ui` this system adds (removed on dispose). */
const API_KEYS = [];

/** @type {ReturnType<typeof create>|null} */
let S = null;

function defineSettings(ctx) {
  const s = ctx.settings;
  const shot = !!(ctx.params && ctx.params.shot);
  s.define({ key: 'ui.hud', type: 'bool', default: true, category: CATEGORY, label: 'Интерфейс прогулки', description: 'Компас, часы, название улицы и подписи. Клавиша H' });
  s.define({ key: 'ui.minimap', type: 'bool', default: true, category: CATEGORY, label: 'Мини-карта', description: 'Клавиша N' });
  s.define({ key: 'ui.minimapRotate', type: 'bool', default: true, category: CATEGORY, label: 'Мини-карта поворачивается по взгляду', description: 'Если выключить, север всегда сверху' });
  s.define({ key: 'ui.minimapRange', type: 'range', min: 150, max: 1200, step: 50, default: 400, unit: 'м', category: CATEGORY, label: 'Охват мини-карты', description: 'Сколько метров города помещается на мини-карте' });
  s.define({ key: 'ui.crosshair', type: 'bool', default: true, category: CATEGORY, label: 'Точка в центре экрана' });
  s.define({ key: 'ui.target', type: 'bool', default: true, category: CATEGORY, label: 'Подписи зданий', description: 'Адрес, год и стиль здания, на которое вы смотрите' });
  s.define({ key: 'ui.targetDistance', type: 'range', min: 40, max: 400, step: 10, default: 150, unit: 'м', category: CATEGORY, label: 'Дальность подписей зданий', description: 'В полёте — втрое дальше' });
  s.define({ key: 'ui.hints', type: 'bool', default: true, category: CATEGORY, label: 'Подсказки о достопримечательностях', description: 'Название места, когда оно рядом или в центре экрана' });
  s.define({ key: 'ui.hintDistance', type: 'range', min: 20, max: 200, step: 10, default: 60, unit: 'м', category: CATEGORY, label: 'Подсказка о месте рядом', description: 'Ближе этого расстояния подсказка видна, куда бы вы ни смотрели' });
  s.define({ key: 'ui.scale', type: 'range', min: 0.8, max: 1.5, step: 0.05, default: 1, unit: '×', category: CATEGORY, label: 'Размер интерфейса' });
  // Not in the menu: `set.ui.show=1` shows the interface in screenshot mode, `set.ui.touch=1` forces the
  // finger layout.
  s.define({ key: 'ui.show', type: 'bool', default: !shot, hidden: true, category: CATEGORY, label: 'Показывать интерфейс' });
  s.define({ key: 'ui.touch', type: 'bool', default: isTouch(), hidden: true, category: CATEGORY, label: 'Раскладка для пальцев' });
}

function create(ctx) {
  const { settings, input, events, player, city } = ctx;

  const root = h('div', { class: 'vw-ui' });
  const toastBox = h('div', { class: 'vw-toasts', 'aria-live': 'polite' });
  const state = {
    /** 'start' while the start screen is up, then 'play'. */
    phase: 'play',
    menu: false,
    photo: false,
    /** False when the interface is switched off (screenshot mode, or the city failed to load). */
    shown: !!settings.get('ui.show') && !city.error,
    touch: !!settings.get('ui.touch'),
    /** True after the browser refused pointer lock on a click (sandboxed frame): look by dragging. */
    lockRefused: false,
    /** True once the player pressed «Начать прогулку» (the user gesture that unlocks audio has happened). */
    started: false,
    /** True while the camera falls to the street at the start (src/world/opening.js); any key or touch ends it. */
    opening: false,
  };
  const emit = (type, payload) => events.emit(type, payload);
  const api = {};
  const app = { ctx, root, state, api, emit, info: new WorldInfo(ctx), map: new MapData(ctx), actionNotes: [], hud: null, cards: null };

  const hud = (app.hud = createHud(app));
  const cards = (app.cards = createCards(app));
  const photo = createPhoto(app);
  const menu = createMenu(app);
  const start = createStart(app);
  root.append(hud.el, cards.el, photo.el, toastBox, menu.el, start.el, photo.flash, photo.viewer);

  const mapKey = keyName(input.bindingOf('map')[0] || 'KeyM');
  menu.addPanel({ id: 'places', title: 'Места', icon: ICONS.places, order: 10, create: createPlacesPanel });
  menu.addPanel({ id: 'map', title: 'Карта', icon: ICONS.map, order: 20, key: mapKey, create: createMapPanel });
  app.walks = createWalks(app);
  menu.addPanel({ id: 'walks', title: 'Прогулки', icon: ICONS.walk, order: 25, create: createWalksPanel });
  menu.addPanel({ id: 'time', title: 'Время и погода', icon: ICONS.time, order: 30, create: createTimePanel });
  menu.addPanel({ id: 'settings', title: 'Настройки', icon: ICONS.settings, order: 40, create: createSettingsPanel });
  menu.addPanel({ id: 'help', title: 'Управление', icon: ICONS.help, order: 50, create: createHelpPanel });

  /** The object a built-in panel returned from its `create` (after the panel was shown once). */
  const panelObject = (id) => {
    const p = menu.panels.find((x) => x.id === id);
    return p && p._custom ? p._custom : null;
  };

  /* ------------------------------------------------------------------------------------------ toasts */

  /** @type {Array<{el: HTMLElement, id?: string, timers: number[]}>} */
  const toasts = [];
  function dropToast(t) {
    const k = toasts.indexOf(t);
    if (k >= 0) toasts.splice(k, 1);
    for (const timer of t.timers) clearTimeout(timer);
    t.el.remove();
  }
  /**
   * A short message at the bottom of the screen.
   * @param {string|Node} content
   * @param {{ms?: number, id?: string}} [opts] `id`: a new toast with the same id replaces the old one
   * @returns {() => void} remove it now
   */
  function toast(content, opts = {}) {
    const life = (t) => {
      const ms = Math.max(800, opts.ms || 3200);
      t.timers.push(setTimeout(() => t.el.classList.add('vw-out'), ms), setTimeout(() => dropToast(t), ms + 450));
    };
    // the same hint again (a door is still open): it stays where it is, without coming in anew
    const same = opts.id && typeof content === 'string' ? toasts.find((t) => t.id === opts.id && t.text === content && !t.el.classList.contains('vw-out')) : null;
    if (same) {
      for (const k of same.timers) clearTimeout(k);
      same.timers.length = 0;
      life(same);
      return () => dropToast(same);
    }
    if (opts.id) for (const t of toasts.filter((x) => x.id === opts.id)) dropToast(t);
    while (toasts.length >= 4) dropToast(toasts[0]);
    const el = h('div', { class: 'vw-toast', role: 'status' }, content);
    const t = { el, id: opts.id, text: content, timers: [] };
    life(t);
    toasts.push(t);
    toastBox.appendChild(el);
    return () => dropToast(t);
  }

  /* -------------------------------------------------------------------------------------- visibility */

  let hudWas = null;
  function apply() {
    state.touch = !!settings.get('ui.touch');
    state.shown = !!settings.get('ui.show') && !city.error;
    root.hidden = !state.shown;
    root.classList.toggle('vw-touch', state.touch);
    root.classList.toggle('vw-in-photo', state.photo);
    root.style.setProperty('--vw-scale', String(settings.get('ui.scale') || 1));
    const hudOn = state.shown && state.phase === 'play' && !state.menu && !state.photo && !state.opening && !!settings.get('ui.hud');
    hud.setVisible(hudOn);
    if (hudWas !== null && hudOn !== hudWas) emit('ui:hud', { visible: hudOn });
    hudWas = hudOn;
  }

  /* ------------------------------------------------------------------------------------ pointer lock */

  let expectUnlock = false;
  let refusedAt = 0;
  function lock(fromClick) {
    if (!input.allowLock || state.touch || input.locked) return;
    input.requestLock().then(
      (ok) => {
        if (ok) {
          state.lockRefused = false;
        } else if (fromClick) {
          state.lockRefused = true;
          refusedAt = performance.now();
        }
      },
      () => {},
    );
  }
  function unlock() {
    if (input.locked) {
      expectUnlock = true;
      input.exitLock();
    }
  }

  /* -------------------------------------------------------------------------------------------- menu */

  let releaseMenu = null;
  /** Open the menu, on a page (`'places' | 'map' | 'time' | 'settings' | 'help'` or an added one). */
  function openMenu(id) {
    if (!state.shown || state.phase !== 'play') return;
    skipOpening();
    if (state.photo) setPhotoMode(false);
    if (!menu.isOpen) {
      releaseMenu = input.block('menu');
      unlock();
    }
    state.menu = true;
    menu.open(id);
    apply();
  }
  /** Close the menu and return to the walk. Call it from a key press or a click, so the pointer locks again. */
  function closeMenu() {
    if (!menu.isOpen) return;
    menu.close();
    if (releaseMenu) releaseMenu();
    releaseMenu = null;
    state.menu = false;
    apply();
    lock(false);
  }
  function toggleMenu(id) {
    if (menu.isOpen && (!id || menu.panel === id)) closeMenu();
    else openMenu(id);
  }

  /* ----------------------------------------------------------------------------------------- start */

  let releaseStart = null;
  /** Show the start screen (it comes up by itself on a normal page load). */
  function showStart() {
    if (!state.shown) return;
    skipOpening();
    if (menu.isOpen) closeMenu();
    if (state.photo) setPhotoMode(false);
    cards.hide();
    for (const t of toasts.slice()) dropToast(t);
    unlock();
    state.phase = 'start';
    if (!releaseStart) releaseStart = input.block('start');
    start.show();
    apply();
  }
  /** Begin the walk. Must run inside a click or a key press: pointer lock and audio start here. */
  function begin() {
    if (state.phase !== 'start') return;
    state.phase = 'play';
    state.started = true;
    start.hide();
    // the fall from the sky, where there is one; the player stands still until the camera is down
    const flight = ctx.world.opening;
    state.opening = !!(flight && flight.play && flight.play());
    if (!state.opening) release();
    apply();
    emit('ui:start', {});
    lock(true);
    if (!state.opening) welcome();
  }
  function release() {
    if (releaseStart) releaseStart();
    releaseStart = null;
  }
  function landed() {
    if (!state.opening) return;
    state.opening = false;
    release();
    apply();
    welcome();
  }
  function skipOpening() {
    if (state.opening) ctx.world.opening.skip();
  }
  function welcome() {
    if (!state.touch) {
      const k = (action, fallback) => keyName(input.bindingOf(action)[0] || fallback);
      toast(`${k('menu', 'Tab')} — меню · ${k('map', 'KeyM')} — карта · ${k('interact', 'KeyE')} — о здании`, { ms: 7000, id: 'welcome' });
    }
  }

  /* ----------------------------------------------------------------------------------------- travel */

  function arrived(name) {
    cards.hide();
    if (menu.isOpen) closeMenu();
    if (player.mode === 'fly') {
      const key = keyName(input.bindingOf('fly')[0] || 'KeyF');
      toast(state.touch ? `${name ? name + '. ' : ''}Вы в полёте` : `${name ? name + '. ' : ''}Вы в полёте: ${key} — спуститься на землю`, { ms: 5200, id: 'travel' });
    } else if (name) {
      toast(name, { id: 'travel' });
    }
  }
  /**
   * Travel to a place (a landmark of the city or of its card file).
   * @param {string} id
   * @returns {boolean} false when there is no such place
   */
  function travelTo(id) {
    const place = app.info.placeById.get(id);
    let ok;
    if (place && !place.inCity) {
      const pose = app.info.placePose(id);
      ok = !!pose && player.teleport(pose);
    } else {
      ok = player.teleportToLandmark(id);
    }
    if (!ok) {
      toast('Не удалось найти это место');
      return false;
    }
    arrived(place ? place.name : '');
    emit('ui:travel', { id, x: player.position.x, z: player.position.z });
    return true;
  }
  /**
   * Travel to a point of the map.
   * @param {number} x world x @param {number} z world z
   * @param {'walk'|'fly'} [mode] on foot (default; moved out of a building when the point is inside one) or
   *   150 m above the point
   */
  function travelToPoint(x, z, mode = 'walk') {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !city.inBounds(x, z, 0)) {
      toast('Эта точка за пределами города');
      return false;
    }
    let ok;
    if (mode === 'fly') {
      ok = player.teleport({ x, z, alt: 150, yaw: player.yawDeg, pitch: -35, mode: 'fly' });
    } else {
      const spot = app.map.freeSpotNear(x, z);
      ok = player.teleport({ x: spot.x, z: spot.z, yaw: player.yawDeg, pitch: 0, mode: 'walk' });
    }
    if (!ok) return false;
    arrived('');
    emit('ui:travel', { id: null, x: player.position.x, z: player.position.z });
    return true;
  }
  /** Open the map with a place selected. */
  function showOnMap(id) {
    openMenu('map');
    const p = panelObject('map');
    if (p && p.select) p.select(id);
  }
  /** The way on foot to a place (system `guide`), shown on the map. */
  function routeTo(id) {
    showOnMap(id);
    const p = panelObject('map');
    if (p && p.route) p.route();
  }
  /** Open the «Места» page with the text of a place unfolded. */
  function showPlaceInList(id) {
    openMenu('places');
    const p = panelObject('places');
    if (p && p.reveal) p.reveal(id);
  }
  /** Open «Настройки» scrolled to one setting (it flashes briefly). */
  function openSetting(key) {
    openMenu('settings');
    const p = panelObject('settings');
    if (p && p.reveal) p.reveal(key);
  }

  /* ------------------------------------------------------------------------------------------ cards */

  /** Systems that may take the interact key first (boarding a boat): each returns true when it acted. */
  const interactClaims = [];

  /** Would the interact key do something else than open a card: the player rides, or stands at an open door? */
  app.keyTaken = () =>
    !!(ctx.player && ctx.player.attachment) || interactClaims.some((c) => c.wants && c.wants()) || toasts.some((t) => t.id && typeof t.text === 'string' && /(^|\. )E — /.test(t.text));

  /** What the interact key does: the card of the thing under the crosshair, or close the open card. */
  function interact() {
    if (!state.shown || state.phase !== 'play' || state.menu || state.photo) return;
    for (const c of interactClaims) if (c.act()) return;
    const aim = hud.aim;
    if (cards.isOpen && (!aim || aim.key === cards.currentKey)) {
      cards.hide();
      return;
    }
    if (!aim) {
      toast('Наведите точку в центре экрана на здание', { id: 'aim', ms: 2400 });
      return;
    }
    if (aim.kind === 'place') cards.showPlace(aim.place);
    else cards.showBuilding(aim.building);
  }
  /** Show the card of a place by id. @returns {boolean} */
  function showPlace(id) {
    const place = app.info.placeById.get(id);
    if (!place || !state.shown) return false;
    if (menu.isOpen) closeMenu();
    cards.showPlace(place);
    return true;
  }

  /* ------------------------------------------------------------------------------------- photo mode */

  function setPhotoMode(on) {
    on = !!on;
    if (on === state.photo || !state.shown || state.phase !== 'play') return;
    if (on && menu.isOpen) closeMenu();
    state.photo = on;
    photo.set(on);
    apply();
  }

  /* -------------------------------------------------------------------------------------------- keys */

  const is = (action, code) => input.bindingOf(action).includes(code);
  const consume = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  function onKeyDown(e) {
    if (!state.shown || e.defaultPrevented) return;
    const code = e.code;
    const t = /** @type {HTMLElement} */ (e.target);
    const typing =
      !!t && ((t.tagName === 'INPUT' && /** @type {HTMLInputElement} */ (t).type !== 'range') || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);

    if (photo.viewerOpen) {
      if (code === 'Escape' || code === 'Enter' || code === 'Space') {
        photo.closeViewer();
        consume(e);
      }
      return;
    }

    if (state.phase === 'start') {
      // Tab walks through the buttons here, as on any page.
      if (code === 'Tab') {
        e.stopPropagation();
        return;
      }
      const onButton = !!document.activeElement && document.activeElement.tagName === 'BUTTON';
      if ((code === 'Enter' || code === 'NumpadEnter') && !onButton && start.canStart) {
        consume(e);
        begin();
      }
      return;
    }

    if (state.opening) {
      if (!e.repeat) skipOpening();
      consume(e);
      return;
    }

    if (menu.isOpen) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!typing && e.repeat && (code === 'Escape' || is('menu', code) || is('map', code))) {
        consume(e);
        return;
      }
      // A panel may use Esc for itself first (the map closes its bubble, a search box clears).
      if (menu.onKey(e)) {
        consume(e);
        return;
      }
      if (typing) {
        // Esc leaves a drop-down list first (the next Esc closes the menu); in an empty search box it closes.
        if (code === 'Escape') {
          consume(e);
          if (t.tagName === 'SELECT') t.blur();
          else closeMenu();
        }
        return;
      }
      if (code === 'Escape' || is('menu', code)) {
        consume(e);
        closeMenu();
      } else if (is('map', code)) {
        consume(e);
        if (menu.panel === 'map') closeMenu();
        else menu.show('map');
      }
      return;
    }

    if (typing || e.repeat) return;

    if (state.photo) {
      if (is('photo', code) || code === 'Escape') {
        consume(e);
        setPhotoMode(false);
      } else if (is('photoSave', code) || code === 'NumpadEnter') {
        // A focused button of the bar acts by itself.
        if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
        consume(e);
        photo.save();
      } else if (is('menu', code)) {
        consume(e);
        openMenu();
      }
      return;
    }

    if (code === 'Escape') {
      // With the pointer locked the browser releases it, and `input:lock` opens the menu.
      if (input.locked) return;
      consume(e);
      if (cards.isOpen) cards.hide();
      else openMenu();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (is('menu', code)) {
      consume(e);
      openMenu();
    } else if (is('map', code)) {
      consume(e);
      openMenu('map');
    } else if (is('interact', code)) {
      interact();
    } else if (is('hud', code)) {
      const on = !settings.get('ui.hud');
      settings.set('ui.hud', on);
      if (!on) toast(`Интерфейс скрыт. ${keyName(code)} — вернуть`, { id: 'hud', ms: 2600 });
    } else if (is('minimap', code)) {
      settings.set('ui.minimap', !settings.get('ui.minimap'));
    } else if (is('photo', code)) {
      setPhotoMode(true);
    }
  }
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('pointerdown', skipOpening, true);

  // A click on the city takes the pointer back (after Esc, or when the first request was refused).
  const canvas = ctx.renderer && ctx.renderer.domElement;
  function onCanvasDown(e) {
    if (!state.shown || state.phase !== 'play' || state.menu) return;
    if (e.pointerType && e.pointerType !== 'mouse') return;
    if (e.button !== 0 || input.locked) return;
    if (state.lockRefused && performance.now() - refusedAt < 2500) return;
    lock(true);
  }
  if (canvas) canvas.addEventListener('pointerdown', onCanvasDown);

  const off = [
    events.on('input:lock', ({ locked }) => {
      if (locked) {
        expectUnlock = false;
        state.lockRefused = false;
        return;
      }
      if (expectUnlock) {
        expectUnlock = false;
        return;
      }
      if (state.opening) {
        skipOpening();
        return;
      }
      // Esc, or the window lost focus: pause in the menu.
      if (state.shown && state.phase === 'play' && !menu.isOpen) openMenu();
    }),
    events.on('settings:changed', (e) => {
      if (e && typeof e.key === 'string' && e.key.startsWith('ui.')) apply();
    }),
    events.on('settings:preset', apply),
    events.on('opening:end', landed),
    // the page is older than the site (core/release.js): some of its code can no longer be loaded
    events.on('release:changed', () => {
      const go = () => {
        try {
          history.replaceState(null, '', returnHash(ctx, location.hash));
        } catch (err) {
          console.warn('[ui] the place is not kept:', err && err.message);
        }
        location.reload();
      };
      const words = state.touch ? 'Вышла новая версия города. Обновите страницу, вы вернётесь на это же место. ' : 'Вышла новая версия города. Обновите страницу (Esc и кнопка), вы вернётесь на это же место. ';
      toast(h('span', null, words, h('button', { class: 'vw-btn vw-btn-primary', style: 'pointer-events:auto;margin-left:0.6em', onclick: go }, 'Обновить')), { ms: 60000, id: 'release' });
    }),
  ];

  /* --------------------------------------------------------------------------------------- the API */

  Object.assign(api, {
    /** The element of the interface (`.vw-ui`). */
    layer: root,
    /** `{ phase: 'start'|'play', started, menu, photo, shown, touch, lockRefused }` — read only. */
    state,
    /** Places of the city and queries on the tiles around the player (src/ui/worldInfo.js). */
    info: app.info,
    /** The city plan used by the map and the minimap (src/ui/mapData.js). */
    map: app.map,
    /** Guided walks and the memory of streets and places (src/ui/walks.js). */
    walks: app.walks,
    openMenu,
    closeMenu,
    toggleMenu,
    /** @param {import('./menu.js').PanelDef} def @returns {() => void} remove */
    addPanel: (def) => menu.addPanel(def),
    removePanel: (id) => menu.removePanel(id),
    /**
     * Put an element on the HUD. Slots: `tl tc tr bl bc br`. The element does not take clicks unless it sets
     * `style.pointerEvents = 'auto'` itself.
     * @param {{id?: string, slot: string, element: HTMLElement, order?: number}} def
     * @returns {() => void} remove
     */
    addHud(def) {
      if (!def || !def.element) return () => {};
      if (def.id) def.element.dataset.hud = def.id;
      hud.place(def.slot, def.element, def.order);
      return () => def.element.remove();
    },
    /** Show or hide the HUD (the same as the `ui.hud` setting, without storing it). */
    setHudVisible: (visible) => settings.set('ui.hud', !!visible, { persist: false }),
    toast,
    /** @param {import('./cards.js').CardDef} def */
    showCard: (def) => {
      if (state.shown) cards.show(def);
    },
    showPlace,
    /** @param {import('./worldInfo.js').BuildingInfo} b */
    showBuilding: (b) => {
      if (state.shown && b) cards.showBuilding(b);
    },
    hideCard: () => cards.hide(),
    interact,
    /**
     * Let a system take the interact key before the building cards: `fn()` returns true when it acted.
     * `wants()` tells without acting whether it would: the label "E — подробнее" makes way then (it does so too for a
     * hint of the system that says what E does: a toast "E — сесть ...").
     * @param {() => boolean} fn @param {() => boolean} [wants] @returns {() => void} removes the claim
     */
    claimInteract(fn, wants, first) {
      const claim = { act: fn, wants };
      if (first) interactClaims.unshift(claim);
      else interactClaims.push(claim);
      return () => {
        const k = interactClaims.indexOf(claim);
        if (k >= 0) interactClaims.splice(k, 1);
      };
    },
    travelTo,
    travelToPoint,
    showOnMap,
    routeTo,
    showPlaceInList,
    openSetting,
    showStart,
    start: begin,
    setPhotoMode,
    savePhoto: () => photo.save(),
    /**
     * Add a line to the «Управление» page for an action another system bound in `ctx.input`.
     * @param {string} action @param {string} label Russian @param {string} [group] heading, default «Другое»
     */
    describeAction(action, label, group) {
      const k = app.actionNotes.findIndex((n) => n.action === action);
      if (k >= 0) app.actionNotes.splice(k, 1);
      app.actionNotes.push({ action, label, group });
    },
  });

  return {
    app,
    root,
    state,
    api,
    hud,
    cards,
    photo,
    menu,
    start,
    apply,
    showStart,
    failed: new Set(),
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('pointerdown', skipOpening, true);
      if (canvas) canvas.removeEventListener('pointerdown', onCanvasDown);
      for (const fn of off) fn();
      for (const t of toasts.slice()) dropToast(t);
      if (releaseMenu) releaseMenu();
      if (releaseStart) releaseStart();
      menu.dispose();
      start.dispose();
      hud.dispose();
      cards.dispose();
      photo.dispose();
      app.walks.dispose();
      app.info.dispose();
      app.map.dispose();
      root.remove();
    },
  };
}

export default {
  id: 'ui',
  deps: [],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    installStyles();
    defineSettings(ctx);
    for (const action of Object.keys(ACTIONS)) {
      if (!ctx.input.bindingOf(action).length) ctx.input.bind(action, ACTIONS[action]);
    }

    S = create(ctx);
    ctx.ui.root.appendChild(S.root);
    for (const key of Object.keys(S.api)) {
      if (key in ctx.ui) continue; // `root` and `overlay` belong to the core
      ctx.ui[key] = S.api[key];
      API_KEYS.push(key);
    }
    S.apply();
    // Systems that started before the interface add their panels and HUD elements now.
    ctx.events.emit('ui:ready', { ui: ctx.ui });
    if (!S.state.shown) return;

    // The card texts: small, wanted by the HUD hints, the places page and the map.
    const loading = S.app.info.loadInfo();
    if (ctx.engine && ctx.engine.busy) ctx.engine.busy.track(loading, 'места');

    const shot = !!(ctx.params && ctx.params.shot);
    if (!shot) {
      // Our start screen replaces the built-in overlay.
      if (ctx.ui.overlay && typeof ctx.ui.overlay.disable === 'function') ctx.ui.overlay.disable();
      S.showStart();
    }
  },

  /** @param {number} dt @param {import('../core/engine.js').Ctx} ctx */
  update(dt) {
    const s = S;
    if (!s || !s.state.shown) return;
    const run = (name, fn) => {
      if (s.failed.has(name)) return;
      try {
        fn();
      } catch (err) {
        s.failed.add(name);
        console.error(`[ui] ${name} failed and was switched off:`, err);
      }
    };
    if (s.state.phase === 'start') run('start', () => s.start.update());
    if (s.state.menu) run('menu', () => s.menu.update(dt));
    run('hud', () => s.hud.update(dt));
    run('cards', () => s.cards.update());
    run('walks', () => s.app.walks.update());
    if (s.state.photo) run('photo', () => s.photo.update());
  },

  dispose() {
    if (!S) return;
    const ctx = S.app.ctx;
    for (const key of API_KEYS) delete ctx.ui[key];
    API_KEYS.length = 0;
    S.dispose();
    S = null;
  },
};
