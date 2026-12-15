/**
 * Settings panel: generated from `ctx.settings.categories()`. Systems define their settings whenever they
 * start, so the panel compares the list of definitions with what it shows and rebuilds itself when they differ.
 */
import { h, clear, icon, ICONS } from '../dom.js';
import { settingRow } from '../controls.js';
import { PRESETS, PRESET_LABELS } from '../../core/settings.js';

const fold = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');

export function createSettingsPanel(app) {
  const { ctx } = app;
  const settings = ctx.settings;
  /** @type {Map<string, {el: HTMLElement, sync: Function, def: Object, group: HTMLElement}>} */
  const rows = new Map();
  let signature = '';
  let checkAt = 0;
  let query = '';

  const search = h('input', { type: 'search', placeholder: 'Найти настройку', 'aria-label': 'Найти настройку', autocomplete: 'off', spellcheck: false });
  search.addEventListener('input', () => {
    query = fold(search.value.trim());
    filter();
  });
  const presetSeg = h('div', { class: 'vw-seg', role: 'group', 'aria-label': 'Качество графики' });
  const presetButtons = PRESETS.map((name) => {
    const b = h('button', { 'aria-pressed': 'false', onclick: () => settings.applyPreset(name) }, PRESET_LABELS[name]);
    presetSeg.appendChild(b);
    return b;
  });
  const custom = h('span', { class: 'vw-set-custom', hidden: true }, 'часть значений изменена вручную');
  const resetAll = h(
    'button',
    {
      class: 'vw-btn',
      onclick: () => {
        settings.reset();
        app.api.toast('Все настройки возвращены к значениям по умолчанию');
      },
    },
    icon(ICONS.reset, 15),
    'Сбросить всё',
  );
  const top = h('div', { class: 'vw-set-top' }, h('span', null, 'Качество графики'), presetSeg, custom, h('span', { style: 'flex:1' }), resetAll);
  const nav = h('div', { class: 'vw-set-nav' });
  const groups = h('div');
  const empty = h('div', { class: 'vw-empty', hidden: true }, 'Ничего не найдено');
  const body = h('div', { class: 'vw-panel-body' }, top, nav, groups, empty);
  const el = h(
    'section',
    { class: 'vw-panel' },
    h('div', { class: 'vw-panel-head' }, h('h2', null, 'Настройки'), h('div', { class: 'vw-search' }, icon(ICONS.search, 16), search)),
    body,
  );

  const sign = () => settings.list().map((d) => `${d.key}:${d.type}:${d.hidden ? 1 : 0}:${d.label}`).join('|');

  function build() {
    signature = sign();
    rows.clear();
    clear(groups);
    clear(nav);
    for (const cat of settings.categories()) {
      const title = h('h3', null, cat.category);
      const group = h('div', { class: 'vw-set-group' }, title);
      for (const def of cat.items) {
        let row;
        try {
          row = settingRow(ctx, def);
        } catch (err) {
          console.warn(`[ui] cannot show the setting "${def.key}": ${err && err.message}`);
          continue;
        }
        rows.set(def.key, { ...row, def, group });
        group.appendChild(row.el);
      }
      groups.appendChild(group);
      nav.appendChild(h('button', { onclick: () => title.scrollIntoView({ block: 'start', behavior: 'smooth' }) }, cat.category));
    }
    nav.hidden = nav.children.length < 3;
    syncPreset();
    filter();
  }

  function filter() {
    let any = false;
    const shown = new Set();
    for (const r of rows.values()) {
      const hit = !query || fold(r.def.label).includes(query) || fold(r.def.description).includes(query) || fold(r.def.category).includes(query) || fold(r.def.key).includes(query);
      r.el.hidden = !hit;
      if (hit) {
        any = true;
        shown.add(r.group);
      }
    }
    for (const g of groups.children) g.hidden = !shown.has(g);
    empty.hidden = any || rows.size === 0;
    nav.hidden = !!query || nav.children.length < 3;
  }

  function syncPreset() {
    presetButtons.forEach((b, k) => b.setAttribute('aria-pressed', PRESETS[k] === settings.preset ? 'true' : 'false'));
    custom.hidden = !settings.custom;
  }

  const off = [
    ctx.events.on('settings:changed', (e) => {
      const r = rows.get(e.key);
      if (r) r.sync();
      syncPreset();
    }),
    ctx.events.on('settings:preset', () => {
      for (const r of rows.values()) r.sync();
      syncPreset();
    }),
  ];

  return {
    el,
    onShow() {
      if (sign() !== signature) build();
      else for (const r of rows.values()) r.sync();
      syncPreset();
    },
    update() {
      // Systems that start late define their settings late.
      const now = performance.now();
      if (now < checkAt) return;
      checkAt = now + 600;
      if (sign() !== signature) build();
    },
    /** Scroll to a setting and mark it for a moment. */
    reveal(key) {
      if (sign() !== signature) build();
      if (query) {
        search.value = '';
        query = '';
        filter();
      }
      const r = rows.get(key);
      if (!r) return;
      r.el.scrollIntoView({ block: 'center' });
      r.el.classList.remove('vw-mark');
      void r.el.offsetWidth;
      r.el.classList.add('vw-mark');
    },
    dispose() {
      for (const fn of off) fn();
    },
  };
}
