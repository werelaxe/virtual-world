/**
 * Start screen: the name of the city over the live scene, the quality choice, the «Начать прогулку» button
 * (its click is the user gesture that takes pointer lock and unlocks audio) and the loading progress while
 * the first tiles arrive.
 */
import { h, clear } from './dom.js';
import { PRESETS, PRESET_LABELS } from '../core/settings.js';
import { BOOT_SHARE } from '../core/overlay.js';
import { leaveCity } from './choose.js';
import { keyName } from './text.js';

/** The line that sets the mood is the city's own (`mood` of src/cities/<id>/index.js); a city without one gets this. */
const MOOD_DEFAULT = 'Настоящий город в натуральную величину: каждая улица и каждый дом — на своём месте.';

export function createStart(app) {
  const { ctx } = app;
  const { city, settings, engine, input } = ctx;
  let open = false;
  let progress = 0;
  let done = false;
  let shownAt = 0;

  const go = h('button', { class: 'vw-btn vw-btn-primary vw-start-go', disabled: true }, 'Начать прогулку');
  go.addEventListener('click', () => app.api.start());

  const presetSeg = h('div', { class: 'vw-seg', role: 'group', 'aria-label': 'Качество графики' });
  const presetButtons = PRESETS.map((name) => {
    const b = h('button', { 'aria-pressed': 'false', onclick: () => settings.applyPreset(name) }, PRESET_LABELS[name]);
    presetSeg.appendChild(b);
    return b;
  });
  const syncPreset = () => presetButtons.forEach((b, k) => b.setAttribute('aria-pressed', PRESETS[k] === settings.preset ? 'true' : 'false'));

  const bar = h('i');
  const progressText = h('div', { class: 'vw-progress-text' }, 'Загрузка…');
  const keys = h('div', { class: 'vw-keys' });
  const other = (city.list || []).length > 1 ? h('button', { class: 'vw-start-other', type: 'button', onclick: leaveCity }, h('span', { 'aria-hidden': 'true' }, '←'), 'Другой город') : null;
  const foot = h('div', { class: 'vw-start-foot' }, city.manifest.attribution ? 'Данные карты © участники OpenStreetMap, лицензия ODbL' : '');

  const el = h(
    'div',
    { class: 'vw-start', hidden: true, role: 'dialog', 'aria-label': 'Начало прогулки' },
    h(
      'div',
      { class: 'vw-start-inner' },
      h('div', { class: 'vw-start-over' }, 'Виртуальная прогулка · масштаб 1:1'),
      h('h1', { class: 'vw-start-title' }, city.name.ru || city.id),
      h('div', { class: 'vw-rule' }),
      h('p', { class: 'vw-start-mood' }, (city.manifest.tagline && city.manifest.tagline.ru) || (city.mod && city.mod.mood) || MOOD_DEFAULT),
      h('div', { class: 'vw-start-row' }, h('span', { class: 'vw-start-label' }, 'Качество графики'), presetSeg),
      go,
      h('div', { class: 'vw-progress' }, h('div', { class: 'vw-progress-bar' }, bar), progressText),
      keys,
      foot,
    ),
    other,
  );

  function buildKeys() {
    clear(keys);
    const first = (action, fallback) => {
      const codes = input.bindingOf(action);
      return codes.length ? keyName(codes[0]) : fallback;
    };
    const item = (label, ...names) => h('div', null, ...names.map((n) => h('span', { class: 'vw-kbd' }, n)), h('span', null, label));
    keys.append(
      item('идти', first('forward', 'W'), first('left', 'A'), first('back', 'S'), first('right', 'D')),
      item('бежать', first('run', 'Shift')),
      item('прыжок', first('jump', 'Пробел')),
      item('полёт', first('fly', 'F')),
      item('осмотреться', 'мышь'),
      item('о здании', first('interact', 'E')),
      item('карта', first('map', 'M')),
      item('меню', first('menu', 'Tab')),
    );
  }

  const off = [
    ctx.events.on('settings:preset', syncPreset),
    ctx.events.on('tiles:ready', () => {
      done = true;
    }),
  ];

  return {
    el,
    get isOpen() {
      return open;
    },
    /** True when the walk may begin (the button is enabled). */
    get canStart() {
      return !go.disabled;
    },
    show() {
      open = true;
      shownAt = performance.now();
      el.hidden = false;
      el.classList.remove('vw-leaving');
      syncPreset();
      buildKeys();
      this.update();
    },
    hide() {
      if (!open) return;
      open = false;
      el.classList.add('vw-leaving');
      setTimeout(() => {
        if (!open) el.hidden = true;
      }, 520);
    },
    focus() {
      if (!go.disabled) go.focus({ preventScroll: true });
    },
    update() {
      if (!open) return;
      // the city from above behind the words (src/world/opening.js): a thinner veil, and the fall hides the rest of the loading
      const flight = ctx.world.opening;
      const sky = !!flight && flight.state === 'sky';
      if (el.classList.contains('vw-start-sky') !== sky) el.classList.toggle('vw-start-sky', sky);
      const tiles = ctx.world.tiles;
      let text;
      let frac;
      if (city.error) {
        text = 'Данные города не загрузились';
        frac = 0;
      } else if (tiles && tiles.stats) {
        const s = tiles.stats;
        const shown = s.near + s.mid;
        const total = shown + s.pending;
        frac = total > 0 ? shown / total : 0;
        if (done || s.initialLoadMs !== null || (total > 0 && s.pending === 0)) {
          done = true;
          frac = 1;
        }
        text = done ? 'Город готов' : s.nearReadyMs !== null ? 'Ближние кварталы готовы, догружаются дальние…' : 'Строим ближние кварталы…';
      } else {
        // No tile system in this session: ready as soon as the engine is.
        frac = engine.isReady ? 1 : 0.3;
        done = engine.isReady && engine.idle;
        text = done ? 'Готово' : 'Загрузка…';
      }
      // one bar from the click on: the overlay of the page has shown its first part (code, start of the systems)
      progress = Math.max(progress, BOOT_SHARE + (1 - BOOT_SHARE) * frac);
      bar.style.width = `${Math.round(progress * 100)}%`;
      if (!done && progress > 0.02 && progress < 1) text += ` ${Math.round(progress * 100)}${' '}%`;
      if (sky && !done && !go.disabled) text = 'Можно начинать: улицы достроятся, пока вы спускаетесь';
      if (progressText.textContent !== text) progressText.textContent = text;
      // The walk may begin as soon as there is something to stand on (or after a while, whatever loads).
      let near = tiles && tiles.stats ? tiles.stats.nearReadyMs !== null || done : true;
      // the city seen from above is enough for the fall: the street arrives on the way, or the camera waits for it up there
      if (!near && sky) near = flight.cityReady;
      const ready = engine.isReady && !city.error && (near || performance.now() - shownAt > 12000);
      if (go.disabled === ready) {
        go.disabled = !ready;
        if (ready && document.activeElement === document.body) go.focus({ preventScroll: true });
      }
    },
    dispose() {
      for (const fn of off) fn();
      el.remove();
    },
  };
}
