/**
 * Information cards: a quiet panel at the side of the view (a sheet from the bottom on a phone) that tells
 * what a landmark or a building is. It does not stop the walk: the player may keep moving, and the card closes
 * by itself when they walk away.
 */
import { h, clear, icon, ICONS } from './dom.js';
import { buildingCard, placeFacts, fmtDist, keyName, NBSP } from './text.js';

/**
 * @typedef {Object} CardDef what `ctx.ui.showCard` takes
 * @property {string} title
 * @property {string} [kicker] small line above the title
 * @property {Array<[string, string]>} [rows] facts: label, value
 * @property {string} [text] running text
 * @property {string} [note] small print under the text (caveats, sources)
 * @property {string} [key] identity of the card; showing the same key again closes it
 * @property {Array<{label: string, primary?: boolean, onClick: () => void}>} [actions] buttons in the footer
 * @property {{x: number, z: number}} [anchor] world point the card is about; the card closes when the player
 *   moves `anchorDistance` metres further from it than they were when it opened
 * @property {number} [anchorDistance] default 120
 */

export function createCards(app) {
  const { ctx } = app;
  const kicker = h('div', { class: 'vw-card-kicker' });
  const title = h('h2', { class: 'vw-card-title' });
  const body = h('div', { class: 'vw-card-body' });
  const footText = h('span');
  const footActions = h('span', { style: 'display:flex;gap:0.5em;flex-wrap:wrap;justify-content:flex-end' });
  const closeBtn = h('button', { class: 'vw-btn vw-btn-quiet vw-btn-icon', 'aria-label': 'Закрыть', title: 'Закрыть (Esc)', onclick: () => api.hide() }, icon(ICONS.close, 18));
  const el = h(
    'aside',
    { class: 'vw-card', hidden: true, role: 'complementary', 'aria-live': 'polite' },
    h('div', { class: 'vw-card-head' }, h('div', null, kicker, title), closeBtn),
    body,
    h('div', { class: 'vw-card-foot' }, footText, footActions),
  );
  // Reading must not move the camera: wheel and drags stay in the card.
  for (const type of ['wheel', 'pointerdown', 'mousedown', 'touchstart']) el.addEventListener(type, (e) => e.stopPropagation(), { passive: true });

  let current = null; // { key, kind, id, anchor, startDist, limit }
  let checkAt = 0;

  /** What the key does to the card: nothing to say while it does something else (gets off a scooter, opens a door). */
  function drawKey() {
    const key = keyName(ctx.input.bindingOf('interact')[0] || 'KeyE');
    const text = app.state.touch || (app.keyTaken && app.keyTaken()) ? '' : `${key}${NBSP}— закрыть`;
    if (footText.textContent !== text) footText.textContent = text;
  }

  const api = {
    el,
    get isOpen() {
      return !!current;
    },
    /** Key of the open card (`p:<place id>`, `b:<building id>` or the caller's own), or ''. */
    get currentKey() {
      return current ? current.key : '';
    },

    /**
     * @param {CardDef} def
     * @param {{kind?: string, id?: string|number}} [meta]
     */
    show(def, meta) {
      const key = def.key || `c:${def.title}`;
      kicker.textContent = def.kicker || '';
      kicker.hidden = !def.kicker;
      title.textContent = def.title || '';
      clear(body);
      if (def.rows && def.rows.length) {
        const facts = h('dl', { class: 'vw-facts' });
        for (const [label, value] of def.rows) facts.append(h('dt', null, label), h('dd', null, value));
        body.appendChild(facts);
      }
      if (def.text) {
        for (const para of String(def.text).split(/\n{2,}/)) body.appendChild(h('p', { class: 'vw-card-text' }, para.trim()));
      }
      if (def.note) body.appendChild(h('p', { class: 'vw-card-note' }, def.note));
      clear(footActions);
      for (const a of def.actions || []) {
        footActions.appendChild(h('button', { class: `vw-btn${a.primary ? ' vw-btn-primary' : ''}`, onclick: a.onClick }, a.label));
      }
      drawKey();
      body.scrollTop = 0;
      // Restart the entrance animation when one card replaces another.
      el.hidden = true;
      void el.offsetWidth;
      el.hidden = false;
      const pos = ctx.player.position;
      const anchor = def.anchor || { x: pos.x, z: pos.z };
      current = {
        key,
        kind: (meta && meta.kind) || 'custom',
        id: meta && meta.id,
        anchor,
        startDist: Math.hypot(pos.x - anchor.x, pos.z - anchor.z),
        limit: def.anchorDistance || 120,
      };
      app.emit('ui:card', { open: true, kind: current.kind, id: current.id });
    },

    /**
     * The card of a landmark.
     * @param {import('./worldInfo.js').Place} place
     */
    showPlace(place) {
      const pos = ctx.player.position;
      const dist = Math.hypot(place.x - pos.x, place.z - pos.z);
      const rows = placeFacts(place);
      const actions = [{ label: 'На карте', onClick: () => app.api.showOnMap(place.id) }];
      if (dist > 400) actions.push({ label: `Отправиться · ${fmtDist(dist)}`, primary: true, onClick: () => app.api.travelTo(place.id) });
      api.show(
        {
          key: `p:${place.id}`,
          kicker: 'Достопримечательность',
          title: place.name,
          rows,
          text: place.text || (rows.length ? '' : 'Для этого места пока нет описания.'),
          actions,
          anchor: { x: place.x, z: place.z },
          anchorDistance: 160,
        },
        { kind: 'place', id: place.id },
      );
    },

    /**
     * The card of an ordinary building: what the data knows, with the right degree of certainty.
     * @param {import('./worldInfo.js').BuildingInfo} b
     */
    showBuilding(b) {
      const card = buildingCard(b);
      api.show(
        {
          key: `b:${b.id}`,
          kicker: card.kicker,
          title: card.title,
          rows: card.rows,
          note: card.note,
          anchor: { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 },
          anchorDistance: 90,
        },
        { kind: 'building', id: b.id },
      );
    },

    hide() {
      if (!current) return;
      const was = current;
      current = null;
      el.hidden = true;
      if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur();
      app.emit('ui:card', { open: false, kind: was.kind, id: was.id });
    },

    update() {
      if (!current) return;
      const now = performance.now();
      if (now < checkAt) return;
      checkAt = now + 400;
      const pos = ctx.player.position;
      const d = Math.hypot(pos.x - current.anchor.x, pos.z - current.anchor.z);
      if (d > current.startDist + current.limit) api.hide();
      else drawKey();
    },

    dispose() {
      el.remove();
    },
  };
  return api;
}
