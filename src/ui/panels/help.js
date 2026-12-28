/**
 * «Управление»: the keys, read from the live bindings of `ctx.input`, so a rebound action shows its real key.
 * Other systems add their own lines with `ctx.ui.describeAction(action, label, group)`.
 */
import { h, clear } from '../dom.js';
import { keyNames } from '../text.js';

/** Lines of the page: `[group, label, actions | literal keys]`. A string in the third place is printed as is. */
const LINES = [
  ['Движение', 'Идти', ['forward', 'left', 'back', 'right']],
  ['Движение', 'Осмотреться', 'мышь'],
  ['Движение', 'Бежать, в полёте — ускориться', ['run']],
  ['Движение', 'Прыжок', ['jump']],
  ['Полёт', 'Взлететь и вернуться на землю', ['fly']],
  ['Полёт', 'Выше', ['flyUp']],
  ['Полёт', 'Ниже', ['flyDown']],
  ['Полёт', 'Скорость полёта', 'колесо мыши'],
  ['Самокат', 'Взять самокат, стоящий рядом, и сойти с него', ['interact']],
  ['Самокат', 'Газ', ['forward']],
  ['Самокат', 'Тормоз, стоя — откатиться назад', ['back']],
  ['Самокат', 'Руль', 'A, D или взгляд'],
  ['Самокат', 'Звонок', ['jump']],
  ['Город', 'Сведения о здании или месте', ['interact']],
  ['Город', 'Карта', ['map']],
  ['Город', 'Меню: места, время, настройки', ['menu'], 'Esc'],
  ['Экран', 'Скрыть и вернуть интерфейс', ['hud']],
  ['Экран', 'Мини-карта', ['minimap']],
  ['Экран', 'Фоторежим', ['photo']],
  ['Экран', 'Сохранить снимок в фоторежиме', ['photoSave']],
  ['Экран', 'Отладочные сведения', ['debug']],
];

export function createHelpPanel(app) {
  const { ctx } = app;
  const grid = h('div', { class: 'vw-help' });
  const about = h(
    'p',
    { class: 'vw-about' },
    'Город построен по открытым данным OpenStreetMap (© участники OpenStreetMap, лицензия ODbL): каждый дом стоит на своём месте и имеет свою высоту. ',
    'Годы постройки и стили взяты из открытых реестров; для рядовых домов они частично оценены по соседней застройке и могут быть неточны. ',
    'Звуки города — записи со свободными лицензиями; голоса прохожих синтезированы: Silero TTS (MIT).',
    // the notices the sources of the heights ask for (docs/design/relief.md 2.1)
    ctx.city.manifest.relief
      ? ' Высоты земли — Copernicus GLO-30 (produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved; the organisations in charge of the Copernicus programme do not incur any liability for any use of it), GEDTM30 v1.2 (Yufeng Ho, Tom Hengl, CC BY 4.0) и ICESat-2 ATL08 (NASA), данные изменены.'
      : null,
  );
  // whose photographs the photo surfaces of the landmarks are made from: read from the index of the city when the page
  // is first opened (docs/photos.md)
  const photoCredit = h('span', null);
  about.appendChild(photoCredit);
  function credits() {
    const lm = ctx.world && ctx.world.landmarks;
    if (photoCredit.textContent || !lm || typeof lm.photoCredits !== 'function') return;
    lm.photoCredits().then(
      (c) => {
        if (c) photoCredit.textContent = ` Мозаики, рельефы, двери и надписи на знаменитых зданиях — по фотографиям с Викисклада: ${c.authors.join(', ')} (${c.licences.join(', ')}).`;
      },
      () => {},
    );
  }
  const body = h('div', { class: 'vw-panel-body' }, grid, about);
  const el = h('section', { class: 'vw-panel' }, h('div', { class: 'vw-panel-head' }, h('h2', null, 'Управление')), body);

  function keysOf(spec, extra) {
    const out = h('span', { class: 'vw-help-keys' });
    if (typeof spec === 'string') {
      out.appendChild(h('i', null, spec));
      return out;
    }
    const names = [];
    for (const action of spec) {
      // The first key of each action is the one to learn; arrows are mentioned once for walking.
      const all = keyNames(ctx.input.bindingOf(action));
      if (!all.length) continue;
      if (spec.length > 1) names.push(all[0]);
      else for (const n of all.slice(0, 3)) names.push(n);
    }
    if (!names.length) return null;
    for (const n of names) if (![...out.children].some((c) => c.textContent === n)) out.appendChild(h('span', { class: 'vw-kbd' }, n));
    if (spec.length > 1 && spec.includes('forward')) out.appendChild(h('i', null, 'или стрелки'));
    if (extra) out.append(h('i', null, 'или'), h('span', { class: 'vw-kbd' }, extra));
    return out;
  }

  function build() {
    clear(grid);
    const groups = new Map();
    const lines = [...LINES, ...app.actionNotes.map((n) => [n.group || 'Другое', n.label, [n.action]])];
    for (const [group, label, spec, extra] of lines) {
      const keys = keysOf(spec, extra);
      if (!keys) continue;
      if (!groups.has(group)) groups.set(group, h('div', null, h('h3', null, group)));
      groups.get(group).appendChild(h('div', { class: 'vw-help-row' }, h('span', null, label), keys));
    }
    for (const g of groups.values()) grid.appendChild(g);
  }

  return {
    el,
    onShow() {
      build();
      credits();
    },
  };
}
