/**
 * «Места»: every landmark of the city with a line about it, grouped by kind, with a search box.
 * A click travels there; the round «i» opens the full text in place.
 */
import { h, clear, icon, ICONS } from '../dom.js';
import { PLACE_GROUPS, fmtDist, placeFacts } from '../text.js';

const fold = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');

/** First sentence of a text (for the one-line description). */
function firstSentence(text) {
  const s = String(text || '').trim();
  const m = /^(.+?[.!?…])(\s|$)/.exec(s);
  return m ? m[1] : s;
}

export function createPlacesPanel(app) {
  const { ctx, info } = app;
  let query = '';
  let built = -1;
  let expanded = null;
  /** @type {Map<string, {el: HTMLElement, dist: HTMLElement, place: Object, more: HTMLElement, detail: HTMLElement|null}>} */
  const rows = new Map();

  const search = h('input', { type: 'search', placeholder: 'Найти место', 'aria-label': 'Найти место', autocomplete: 'off' });
  search.addEventListener('input', () => {
    query = fold(search.value.trim());
    filter();
  });
  const list = h('div');
  const empty = h('div', { class: 'vw-empty', hidden: true }, 'Ничего не найдено. Попробуйте название, стиль или имя архитектора.');
  const body = h('div', { class: 'vw-panel-body' }, list, empty);
  const el = h(
    'section',
    { class: 'vw-panel' },
    h('div', { class: 'vw-panel-head' }, h('h2', null, 'Места'), h('div', { class: 'vw-search' }, icon(ICONS.search, 16), search)),
    body,
  );

  function toggle(id, force) {
    const r = rows.get(id);
    if (!r) return;
    const want = force !== undefined ? force : expanded !== id;
    if (expanded && expanded !== id) toggle(expanded, false);
    if (want) {
      if (!r.detail) {
        const p = r.place;
        const facts = h('dl', { class: 'vw-facts' });
        for (const [label, value] of placeFacts(p)) facts.append(h('dt', null, label), h('dd', null, value));
        r.detail = h(
          'div',
          { class: 'vw-place-detail' },
          facts.children.length ? facts : null,
          p.text ? h('p', null, p.text) : h('p', null, 'Для этого места пока нет описания.'),
          h('div', { style: 'margin-top:0.8em' }, h('button', { class: 'vw-btn vw-btn-primary', onclick: () => app.api.travelTo(p.id) }, 'Отправиться туда'), ctx.world.guide && p.inCity ? h('button', { class: 'vw-btn', style: 'margin-left:0.5em', onclick: () => app.api.routeTo(p.id) }, 'Маршрут') : null),
        );
        r.el.appendChild(r.detail);
      }
      r.detail.hidden = false;
      expanded = id;
    } else {
      if (r.detail) r.detail.hidden = true;
      if (expanded === id) expanded = null;
    }
    r.more.setAttribute('aria-expanded', want ? 'true' : 'false');
  }

  function build() {
    built = info.version;
    rows.clear();
    expanded = null;
    clear(list);
    const byGroup = new Map(PLACE_GROUPS.map(([key]) => [key, []]));
    for (const p of info.places) (byGroup.get(p.group) || byGroup.get('other')).push(p);
    for (const [key, title] of PLACE_GROUPS) {
      const places = byGroup.get(key);
      if (!places.length) continue;
      const grid = h('div', { class: 'vw-places' });
      for (const p of places) {
        const dist = h('span', { class: 'vw-place-dist' });
        const meta = [p.year, p.style].filter(Boolean).join(' · ');
        const line = p.text ? firstSentence(p.text) : '';
        const go = h(
          'button',
          { class: 'vw-place-go', title: 'Отправиться туда', onclick: () => app.api.travelTo(p.id) },
          h('div', { class: 'vw-place-top' }, h('span', { class: 'vw-place-name' }, p.name), dist),
          meta ? h('div', { class: 'vw-place-meta' }, meta) : null,
          line ? h('div', { class: 'vw-place-line' }, line) : null,
        );
        const more = h(
          'button',
          { class: 'vw-place-more', 'aria-expanded': 'false', 'aria-label': `Подробнее: ${p.name}`, title: 'Подробнее', onclick: () => toggle(p.id) },
          icon(ICONS.info, 19),
        );
        const row = h('div', { class: 'vw-place', dataset: { group: key } }, h('div', { class: 'vw-place-row' }, go, more));
        rows.set(p.id, { el: row, dist, place: p, more, detail: null });
        grid.appendChild(row);
      }
      list.appendChild(h('div', { class: 'vw-place-group' }, h('h3', null, title, h('span', null, String(places.length))), grid));
    }
    if (!info.places.length) list.appendChild(h('div', { class: 'vw-empty' }, 'В данных этого города пока нет отмеченных мест.'));
    distances();
    filter();
  }

  function distances() {
    const pos = ctx.player.position;
    for (const r of rows.values()) r.dist.textContent = fmtDist(Math.hypot(r.place.x - pos.x, r.place.z - pos.z));
  }

  function filter() {
    let any = false;
    for (const r of rows.values()) {
      const p = r.place;
      const hit = !query || fold(`${p.name} ${p.label} ${p.style || ''} ${p.architect || ''} ${p.year || ''} ${p.text || ''}`).includes(query);
      r.el.hidden = !hit;
      any = any || hit;
    }
    for (const g of list.querySelectorAll('.vw-place-group')) {
      g.hidden = ![...g.querySelectorAll('.vw-place')].some((n) => !n.hidden);
    }
    empty.hidden = any || rows.size === 0;
  }

  const off = info.onPlaces(() => {
    if (!el.hidden) build();
  });

  return {
    el,
    onShow() {
      if (built !== info.version) build();
      else distances();
    },
    /** Open the full text of a place and scroll to it. */
    reveal(id) {
      if (built !== info.version) build();
      if (query) {
        search.value = '';
        query = '';
        filter();
      }
      toggle(id, true);
      const r = rows.get(id);
      if (r) r.el.scrollIntoView({ block: 'center' });
    },
    dispose() {
      off();
    },
  };
}
