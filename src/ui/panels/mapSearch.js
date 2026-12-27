/**
 * The search box of the map: «Улица, дом или место». The address index (`addresses.vwz`) is fetched when the box is
 * first used; the places are there at once. What matches what is decided in ../addressSearch.js.
 */
import { h, clear, icon, ICONS } from '../dom.js';
import { fmtDist, tidyAddress } from '../text.js';
import { AddressIndex } from '../addressSearch.js';
import { fetchVwz } from '../../core/vwz.js';
import { theCity } from '../../cities/index.js';

const LIMIT = 8;
let serial = 0;

/**
 * @param {Object} app the interface (see ui.js)
 * @param {(hit: import('../addressSearch.js').SearchHit) => void} choose
 */
export function createMapSearch(app, choose) {
  const { ctx, info } = app;
  const listId = `vw-find-${++serial}`;
  const input = /** @type {HTMLInputElement} */ (
    h('input', {
      type: 'search',
      placeholder: 'Улица, дом или место',
      'aria-label': 'Улица, дом или место',
      autocomplete: 'off',
      spellcheck: false,
      enterkeyhint: 'search',
      role: 'combobox',
      'aria-expanded': 'false',
      'aria-controls': listId,
    })
  );
  const list = h('div', { class: 'vw-find-list', id: listId, role: 'listbox', hidden: true });
  const el = h('div', { class: 'vw-search vw-find' }, icon(ICONS.search, 16), input, list);

  let index = new AddressIndex(null, info.places, theCity().address);
  /** 'no' | 'loading' | 'ready' | 'failed' */
  let state = 'no';
  let hits = [];
  let active = 0;

  function load() {
    if (state === 'loading' || state === 'ready') return;
    state = 'loading';
    fetchVwz(ctx.city.dataUrl('addresses.vwz')).then(
      (data) => {
        index = new AddressIndex(data, info.places, theCity().address);
        state = 'ready';
        if (input.value.trim()) run();
      },
      (err) => {
        console.warn('[ui] the address index did not load:', err.message);
        state = 'failed'; // the next use of the box tries again
        if (input.value.trim()) run();
      },
    );
  }

  const offPlaces = info.onPlaces(() => index.setPlaces(info.places));

  function show(open) {
    list.hidden = !open;
    input.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function mark(k, scroll) {
    active = k;
    [...list.children].forEach((row, n) => row.setAttribute('aria-selected', n === k ? 'true' : 'false'));
    const row = list.children[k];
    if (row && row.id) input.setAttribute('aria-activedescendant', row.id);
    if (row && scroll) row.scrollIntoView({ block: 'nearest' });
  }

  function run() {
    const q = input.value.trim();
    const pos = ctx.player.position;
    hits = q ? index.search(q, { limit: LIMIT, x: pos.x, z: pos.z }) : [];
    clear(list);
    input.removeAttribute('aria-activedescendant');
    hits.forEach((hit, k) => {
      const sub = [hit.kind === 'street' ? hit.sub || 'улица целиком' : hit.sub, fmtDist(Math.hypot(hit.x - pos.x, hit.z - pos.z))].filter(Boolean).join(' · ');
      // a press must not take the focus from the box before the click arrives
      list.appendChild(
        h(
          'button',
          { id: `${listId}-${k}`, role: 'option', tabIndex: -1, onpointerdown: (e) => e.preventDefault(), onclick: () => pick(k), onpointermove: () => active !== k && mark(k, false) },
          icon(hit.kind === 'place' ? ICONS.places : hit.kind === 'street' ? ICONS.map : ICONS.locate, 16),
          h('span', null, tidyAddress(hit.title), h('small', null, sub)),
        ),
      );
    });
    if (q && !hits.length) {
      const said = state === 'loading' ? 'Загружаю адреса…' : state === 'failed' ? 'Адреса не загрузились. Проверьте связь и попробуйте ещё раз.' : 'Ничего не нашлось. Попробуйте название улицы без номера дома.';
      list.appendChild(h('p', null, said));
    }
    show(!!q);
    if (hits.length) mark(0, false);
  }

  function pick(k) {
    const hit = hits[k];
    if (!hit) return;
    show(false);
    input.value = tidyAddress(hit.title);
    input.blur();
    choose({ ...hit, title: tidyAddress(hit.title) });
  }

  input.addEventListener('focus', () => {
    load();
    input.select();
    if (input.value.trim()) run();
  });
  input.addEventListener('blur', () => show(false));
  input.addEventListener('input', () => {
    load();
    run();
  });

  return {
    el,
    input,
    /** Keys while the box has the focus; true when the key was used. @param {KeyboardEvent} e */
    onKey(e) {
      if (e.target !== input) return false;
      if (e.isComposing) return false;
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
        if (hits.length) {
          if (list.hidden) show(true);
          mark((active + (e.code === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length, true);
        }
        return true;
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.key === 'Enter') {
        pick(active);
        return true;
      }
      return false;
    },
    dispose() {
      offPlaces();
    },
  };
}
