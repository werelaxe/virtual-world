/**
 * Controls generated from setting definitions (`ctx.settings.define`): a slider for `range`, a switch for
 * `bool`, a segmented control or a list for `select`. Used by the settings panel and by the time and weather
 * panel, so a setting looks and behaves the same wherever it is shown.
 */
import { h, icon, ICONS } from './dom.js';
import { NBSP, fmtNum } from './text.js';

/** Number of decimals a range with this step needs. */
export function stepDigits(step) {
  if (!(step > 0) || step >= 1) return 0;
  const s = String(step);
  const dot = s.indexOf('.');
  return dot < 0 ? 0 : Math.min(4, s.length - dot - 1);
}

/**
 * A setting value as text: `600` + `'м'` -> `"600 м"`, `true` -> `"да"`.
 * @param {import('../core/settings.js').SettingDef} def @param {any} value
 */
export function formatValue(def, value) {
  if (def.type === 'bool') return value ? 'да' : 'нет';
  if (def.type === 'select') {
    const o = def.options.find((x) => x.value === value);
    return o ? o.label : String(value);
  }
  const n = fmtNum(Number(value), stepDigits(def.step));
  if (!def.unit) return n;
  return /^[°%×]/.test(def.unit) ? n + def.unit : `${n}${NBSP}${def.unit}`;
}

/**
 * The bare control of a setting, bound both ways to `ctx.settings`.
 * @param {import('../core/engine.js').Ctx} ctx
 * @param {import('../core/settings.js').SettingDef} def
 * @param {{chips?: boolean}} [opts] `chips`: show every option of a select as a button that wraps onto lines
 *   (for a panel with room to spare: the weather, the clouds)
 * @returns {{el: HTMLElement, value: HTMLElement|null, sync: () => void}} `value`: the read-out of a range
 */
export function settingControl(ctx, def, opts) {
  const settings = ctx.settings;
  const id = `vw-set-${def.key.replace(/[^\w-]/g, '-')}`;
  if (def.type === 'bool') {
    const el = h('button', { class: 'vw-switch', role: 'switch', id, 'aria-checked': 'false', 'aria-label': def.label });
    el.addEventListener('click', () => settings.set(def.key, !settings.get(def.key)));
    const sync = () => el.setAttribute('aria-checked', settings.get(def.key) ? 'true' : 'false');
    sync();
    return { el, value: null, sync };
  }
  if (def.type === 'select') {
    // A few short options read best side by side; long lists go into a native list.
    const chars = def.options.reduce((n, o) => n + String(o.label).length, 0);
    const chips = !!(opts && opts.chips);
    if (chips || (def.options.length <= 4 && chars <= 24)) {
      const el = h('div', { class: chips ? 'vw-chips' : 'vw-seg', role: 'group', id, 'aria-label': def.label });
      const buttons = def.options.map((o) => {
        const b = h('button', { 'aria-pressed': 'false', onclick: () => settings.set(def.key, o.value) }, String(o.label));
        el.appendChild(b);
        return b;
      });
      const sync = () => {
        const v = settings.get(def.key);
        buttons.forEach((b, k) => b.setAttribute('aria-pressed', def.options[k].value === v ? 'true' : 'false'));
      };
      sync();
      return { el, value: null, sync };
    }
    const el = h('select', { class: 'vw-select', id, 'aria-label': def.label });
    def.options.forEach((o, k) => el.appendChild(h('option', { value: String(k) }, String(o.label))));
    el.addEventListener('change', () => {
      const o = def.options[Number(el.value)];
      if (o) settings.set(def.key, o.value);
    });
    const sync = () => {
      const v = settings.get(def.key);
      el.value = String(Math.max(0, def.options.findIndex((o) => o.value === v)));
    };
    sync();
    return { el, value: null, sync };
  }
  const min = def.min !== undefined ? def.min : 0;
  const max = def.max !== undefined ? def.max : 1;
  const el = h('input', { class: 'vw-range', type: 'range', id, min: String(min), max: String(max), step: String(def.step > 0 ? def.step : 'any'), 'aria-label': def.label });
  const value = h('output', { class: 'vw-set-val', for: id });
  const paint = () => {
    const v = Number(el.value);
    el.style.setProperty('--vw-fill', `${max > min ? ((v - min) / (max - min)) * 100 : 0}%`);
    value.textContent = formatValue(def, v);
  };
  el.addEventListener('input', () => {
    settings.set(def.key, Number(el.value));
    paint();
  });
  const sync = () => {
    el.value = String(settings.get(def.key));
    paint();
  };
  sync();
  return { el, value, sync };
}

/**
 * A full row: label with description, control, read-out and a reset button that appears once the user has
 * changed the value.
 * @param {import('../core/engine.js').Ctx} ctx
 * @param {import('../core/settings.js').SettingDef} def
 * @param {{chips?: boolean, heading?: string}} [opts] `chips`: see `settingControl`; a row with chips puts them on
 *   a line of their own. `heading`: the title of the section the row stands in; a label that only repeats it is
 *   left out (the description stays)
 * @returns {{el: HTMLElement, key: string, sync: () => void}}
 */
export function settingRow(ctx, def, opts) {
  const settings = ctx.settings;
  const c = settingControl(ctx, def, opts);
  const reset = h(
    'button',
    { class: 'vw-set-reset', title: 'Вернуть значение по умолчанию', 'aria-label': `Вернуть значение по умолчанию: ${def.label}`, onclick: () => settings.reset(def.key) },
    icon(ICONS.reset, 15),
  );
  // The description of a setting often says it already.
  const restartNote = !!def.restart && !/перезагруз/i.test(def.description || '');
  const repeats = !!(opts && opts.heading) && opts.heading.toLowerCase() === String(def.label).toLowerCase();
  const label = h(
    'label',
    { class: 'vw-set-label', for: c.el.id, 'aria-label': repeats ? def.label : null },
    repeats ? null : def.label,
    def.description || restartNote ? h('small', null, def.description || '', restartNote ? h('span', { class: 'vw-restart' }, def.description ? ' · ' : '', 'нужна перезагрузка страницы') : null) : null,
  );
  const wide = c.el.classList.contains('vw-chips');
  const el = h('div', { class: `vw-set-row${wide ? ' vw-set-wide' : ''}`, dataset: { key: def.key } }, label, h('div', { class: 'vw-set-ctl' }, c.el, c.value), reset);
  const sync = () => {
    c.sync();
    el.classList.toggle('vw-changed', settings.isOverridden(def.key));
  };
  sync();
  return { el, key: def.key, sync };
}
